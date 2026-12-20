const { Op, QueryTypes } = require('sequelize');
const { JobListing, User, sequelize } = require('../models');
const { getEmbedding } = require('../services/embeddingClient');
const { combineScore, skillCoverage, missingSkills } = require('../services/scoringService');
const { loadProfileForMatching } = require('../services/profileResumeService');
const { kick } = require('../services/scoreQueue');

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

// Build the text that represents a job for semantic search
const buildJobText = ({ title, description, skills }) => {
  const skillText = Array.isArray(skills)
    ? skills.join(', ')
    : '';

  return `
    Job Title: ${title || ''}
    Job Description: ${description || ''}
    Skills: ${skillText}
  `.trim();
};

// CREATE JOB
const createJob = async (req, res) => {
  try {
    const {
      title,
      description,
      location,
      job_type,
      salary,
      skills
    } = req.body;

    const normalizedSkills = Array.isArray(skills) ? skills : [];

    // Generate semantic-search embedding
    const jobText = buildJobText({
      title,
      description,
      skills: normalizedSkills
    });

    const embedding = await getEmbedding(jobText);

    const job = await JobListing.create({
      title,
      description,
      location: location || null,
      job_type: job_type || null,
      salary: salary || null,
      skills: normalizedSkills,
      employer_id: req.user.id,
      status: 'open'
    });

    // Store the vector separately because Sequelize doesn't natively
    // handle pgvector with DataTypes.JSON.
    await sequelize.query(
      `
      UPDATE "JobListings"
      SET embedding = :embedding
      WHERE id = :id
      `,
      {
        replacements: {
          embedding: `[${embedding.join(',')}]`,
          id: job.id
        }
      }
    );

    // Fetch the updated job so the response contains the stored data
    const savedJob = await JobListing.findByPk(job.id);

    res.status(201).json({
      message: 'Job created successfully',
      job: savedJob
    });

  } catch (err) {
    console.error('CREATE JOB ERROR:', err);

    res.status(500).json({
      message: 'Server error',
      error: err.message
    });
  }
};


// GET ALL JOBS — semantic search + pagination
//
// Examples:
// GET /jobs
// GET /jobs?q=software
// GET /jobs?q=backend%20developer&page=1&limit=10
//
const JOB_TYPES = ['full-time', 'part-time', 'internship'];

const WORK_MODE_PATTERNS = {
  remote: 'remote',
  hybrid: 'hybrid',
  'on-site': 'on[- ]?site'
};

const SEARCH_MIN_SIMILARITY = Number(process.env.SEARCH_MIN_SIMILARITY) || 0.45;
const SEARCH_GAP = Number(process.env.SEARCH_GAP) || 0.06;
const MATCH_POOL = 300;

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseFilters = (query) => {
  const jobType = String(query.job_type || '').trim().toLowerCase();
  const workMode = String(query.work_mode || '').trim().toLowerCase();
  const location = String(query.location || '').trim().slice(0, 60);

  return {
    jobType: JOB_TYPES.includes(jobType) ? jobType : null,
    workPattern: WORK_MODE_PATTERNS[workMode] || null,
    location: location || null
  };
};

const buildConditions = (filters) => {
  const parts = [];
  const replacements = {};

  if (filters.jobType) {
    parts.push('AND j.job_type ILIKE :jobType');
    replacements.jobType = filters.jobType;
  }

  if (filters.workPattern) {
    parts.push('AND j.location ~* :workPattern');
    replacements.workPattern = filters.workPattern;
  }

  if (filters.location) {
    parts.push('AND j.location ILIKE :location');
    replacements.location = `%${escapeLike(filters.location)}%`;
  }

  return { sql: parts.join('\n          '), replacements };
};

const JOB_COLUMNS = `
  j.id,
  j.title,
  j.description,
  j.employer_id,
  j.status,
  j."createdAt",
  j."updatedAt",
  j.location,
  j.job_type,
  j.salary,
  j.skills,
  u.id AS "employer.id",
  u.name AS "employer.name",
  u.email AS "employer.email"
`;

const shapeRow = (row) => {
  const job = {
    id: row.id,
    title: row.title,
    description: row.description,
    employer_id: row.employer_id,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    location: row.location,
    job_type: row.job_type,
    salary: row.salary,
    skills: row.skills,
    employer: {
      id: row['employer.id'],
      name: row['employer.name'],
      email: row['employer.email']
    }
  };

  if (row.similarity !== undefined) {
    job.similarity = Number(row.similarity);
    job.keyword_match = row.keyword_match;
  }

  return job;
};

const searchRows = async ({ q, filters, orderBy, limit, offset }) => {
  const queryEmbedding = await getEmbedding(q);
  const conditions = buildConditions(filters);

  return sequelize.query(
    `
    WITH scored AS (
      SELECT
        ${JOB_COLUMNS},
        1 - (j.embedding <=> CAST(:embedding AS vector)) AS similarity,
        (
          CONCAT_WS(' ', j.title, CAST(j.skills AS text)) ~* :keywordPattern
        ) AS keyword_match
      FROM "JobListings" j
      JOIN "Users" u ON u.id = j.employer_id
      WHERE j.status = 'open'
        AND j.embedding IS NOT NULL
        ${conditions.sql}
    ),
    best AS (
      SELECT MAX(similarity) AS top FROM scored
    )
    SELECT scored.*, COUNT(*) OVER() AS total_count
    FROM scored
    CROSS JOIN best
    WHERE scored.keyword_match
       OR scored.similarity >= GREATEST(:minSimilarity, best.top - :gap)
    ORDER BY scored.keyword_match DESC, ${orderBy}
    LIMIT :limit
    OFFSET :offset
    `,
    {
      replacements: {
        ...conditions.replacements,
        embedding: `[${queryEmbedding.join(',')}]`,
        keywordPattern: `(^|[^[:alnum:]])${escapeRegex(q)}([^[:alnum:]]|$)`,
        minSimilarity: SEARCH_MIN_SIMILARITY,
        gap: SEARCH_GAP,
        limit,
        offset
      },
      type: QueryTypes.SELECT
    }
  );
};

const browseRows = async ({ filters, limit }) => {
  const conditions = buildConditions(filters);

  return sequelize.query(
    `
    SELECT ${JOB_COLUMNS}
    FROM "JobListings" j
    JOIN "Users" u ON u.id = j.employer_id
    WHERE j.status = 'open'
      ${conditions.sql}
    ORDER BY j."createdAt" DESC, j.id DESC
    LIMIT :limit
    `,
    {
      replacements: { ...conditions.replacements, limit },
      type: QueryTypes.SELECT
    }
  );
};

const attachMatch = async (jobs, profile) => {
  if (!jobs.length) return jobs;

  const rows = await sequelize.query(
    `
    SELECT id, 1 - (embedding <=> CAST(:embedding AS vector)) AS similarity
    FROM "JobListings"
    WHERE id IN (:ids) AND embedding IS NOT NULL
    `,
    {
      replacements: { embedding: profile.embedding, ids: jobs.map((job) => job.id) },
      type: QueryTypes.SELECT
    }
  );

  const similarityById = new Map(rows.map((row) => [row.id, Number(row.similarity)]));

  return jobs.map((job) => {
    const coverage = skillCoverage(profile.parsed_text, job.skills);
    return {
      ...job,
      match_score: combineScore(similarityById.get(job.id) ?? 0, coverage),
      match_skills: coverage.matched,
      missing_skills: missingSkills(job.skills, coverage.matched)
    };
  });
};

const getAllJobs = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || DEFAULT_LIMIT, 1),
      MAX_LIMIT
    );

    const q = (req.query.q || '').trim().slice(0, 100);
    const sortRecent = req.query.sort === 'recent';
    const filters = parseFilters(req.query);
    const offset = (page - 1) * limit;

    const profile =
      req.user && req.user.role === 'applicant'
        ? await loadProfileForMatching(req.user.id)
        : null;

    const sortMatch = req.query.sort === 'match' && Boolean(profile);

    let jobs;
    let total;

    if (sortMatch) {
      const rows = q
        ? await searchRows({
            q,
            filters,
            orderBy: 'scored.similarity DESC',
            limit: MATCH_POOL,
            offset: 0
          })
        : await browseRows({ filters, limit: MATCH_POOL });

      const ranked = (await attachMatch(rows.map(shapeRow), profile)).sort(
        (a, b) =>
          b.match_score - a.match_score ||
          new Date(b.createdAt) - new Date(a.createdAt)
      );

      total = ranked.length;
      jobs = ranked.slice(offset, offset + limit);
    } else if (q) {
      const orderBy = sortRecent
        ? 'scored."createdAt" DESC, scored.id DESC'
        : 'scored.similarity DESC';

      const rows = await searchRows({ q, filters, orderBy, limit, offset });

      total = rows.length ? Number(rows[0].total_count) : 0;
      jobs = rows.map(shapeRow);
    } else {
      const where = { status: 'open' };

      if (filters.jobType) {
        where.job_type = { [Op.iLike]: filters.jobType };
      }

      const locationConditions = [];

      if (filters.workPattern) {
        locationConditions.push({ [Op.iRegexp]: filters.workPattern });
      }

      if (filters.location) {
        locationConditions.push({
          [Op.iLike]: `%${escapeLike(filters.location)}%`
        });
      }

      if (locationConditions.length === 1) {
        where.location = locationConditions[0];
      } else if (locationConditions.length > 1) {
        where[Op.and] = locationConditions.map((condition) => ({
          location: condition
        }));
      }

      const { count, rows } = await JobListing.findAndCountAll({
        where,
        include: [{
          model: User,
          as: 'employer',
          attributes: ['id', 'name', 'email']
        }],
        order: [
          ['createdAt', 'DESC'],
          ['id', 'DESC']
        ],
        limit,
        offset
      });

      total = count;
      jobs = rows.map((row) => row.toJSON());
    }

    if (profile && !sortMatch) {
      jobs = await attachMatch(jobs, profile);
    }

    res.json({
      jobs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    console.error('GET JOBS ERROR:', err);

    res.status(500).json({
      message: 'Server error',
      error: err.message
    });
  }
};


// GET SINGLE JOB
const getJobById = async (req, res) => {
  try {
    const job = await JobListing.findByPk(req.params.id, {
      include: [{
        model: User,
        as: 'employer',
        attributes: ['id', 'name', 'email']
      }]
    });

    if (!job) {
      return res.status(404).json({
        message: 'Job not found'
      });
    }

    res.json(job);

  } catch (err) {
    res.status(500).json({
      message: 'Server error',
      error: err.message
    });
  }
};


// GET EMPLOYER'S OWN JOBS
const getMyJobs = async (req, res) => {
  try {
    const jobs = await JobListing.findAll({
      where: {
        employer_id: req.user.id
      },

      order: [
        ['createdAt', 'DESC']
      ]
    });

    res.json(jobs);

  } catch (err) {
    res.status(500).json({
      message: 'Server error',
      error: err.message
    });
  }
};


// UPDATE JOB
const UPDATABLE_FIELDS = [
  'title',
  'description',
  'location',
  'job_type',
  'salary',
  'skills',
  'status'
];

const updateJob = async (req, res) => {
  try {
    const job = await JobListing.findByPk(req.params.id);

    if (!job) {
      return res.status(404).json({
        message: 'Job not found'
      });
    }

    if (job.employer_id !== req.user.id) {
      return res.status(403).json({
        message: 'Not authorized to update this job'
      });
    }

    const updates = {};

    for (const field of UPDATABLE_FIELDS) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.status !== undefined && !['open', 'closed'].includes(updates.status)) {
      return res.status(400).json({ message: 'Status must be open or closed' });
    }

    for (const field of ['title', 'description']) {
      if (updates[field] !== undefined) {
        updates[field] = String(updates[field]).trim();
        if (!updates[field]) {
          return res.status(400).json({ message: `${field} cannot be empty` });
        }
      }
    }

    if (updates.skills !== undefined) {
      const rawSkills = Array.isArray(updates.skills)
        ? updates.skills
        : String(updates.skills).split(',');

      updates.skills = rawSkills
        .map((skill) => String(skill).trim())
        .filter(Boolean);
    }

    if (updates.salary !== undefined) {
      updates.salary =
        updates.salary === null || updates.salary === ''
          ? null
          : String(updates.salary);
    }

    const contentChanged = ['title', 'description', 'skills'].some(
      (field) =>
        updates[field] !== undefined &&
        JSON.stringify(updates[field]) !== JSON.stringify(job[field])
    );

    await job.update(updates);

    if (contentChanged) {
      const jobText = buildJobText({
        title: job.title,
        description: job.description,
        skills: job.skills
      });

      const embedding = await getEmbedding(jobText);

      await sequelize.query(
        `
        UPDATE "JobListings"
        SET embedding = :embedding
        WHERE id = :id
        `,
        {
          replacements: {
            embedding: `[${embedding.join(',')}]`,
            id: job.id
          }
        }
      );

      await sequelize.query(
        `
        UPDATE "Scores"
        SET status = 'pending'
        WHERE status IN ('done', 'failed')
          AND application_id IN (
            SELECT id FROM "Applications" WHERE job_id = :id
          )
        `,
        { replacements: { id: job.id } }
      );

      kick();
    }

    const updatedJob = await JobListing.findByPk(job.id);

    res.json({
      message: 'Job updated successfully',
      job: updatedJob
    });

  } catch (err) {
    console.error('UPDATE JOB ERROR:', err);

    res.status(500).json({
      message: 'Server error',
      error: err.message
    });
  }
};


// DELETE JOB
const deleteJob = async (req, res) => {
  try {
    const job = await JobListing.findByPk(req.params.id);

    if (!job) {
      return res.status(404).json({
        message: 'Job not found'
      });
    }

    if (job.employer_id !== req.user.id) {
      return res.status(403).json({
        message: 'Not authorized to delete this job'
      });
    }

    await job.destroy();

    res.json({
      message: 'Job deleted successfully'
    });

  } catch (err) {
    res.status(500).json({
      message: 'Server error',
      error: err.message
    });
  }
};


module.exports = {
  createJob,
  getAllJobs,
  getJobById,
  getMyJobs,
  updateJob,
  deleteJob
};