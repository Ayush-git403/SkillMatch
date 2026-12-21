const { ProfileResume, ResumeChunk, sequelize } = require('../models');
const { getEmbedding, getEmbeddings } = require('./embeddingClient');
const { chunkResume } = require('./chunker');

const toVector = (embedding) => `[${embedding.join(',')}]`;

const clearResumeChunks = (userId) =>
  ResumeChunk.destroy({ where: { user_id: userId } });

const indexResume = async (userId, text) => {
  const chunks = chunkResume(text);
  if (!chunks.length) {
    await clearResumeChunks(userId);
    return 0;
  }

  const embeddings = await getEmbeddings(
    chunks.map((chunk) =>
      chunk.section ? `${chunk.section}\n${chunk.content}` : chunk.content
    )
  );

  await sequelize.transaction(async (transaction) => {
    await ResumeChunk.destroy({ where: { user_id: userId }, transaction });

    for (const chunk of chunks) {
      await sequelize.query(
        `
        INSERT INTO "ResumeChunks"
          (user_id, chunk_index, section, content, embedding, "createdAt", "updatedAt")
        VALUES
          (:userId, :index, :section, :content, CAST(:embedding AS vector), NOW(), NOW())
        `,
        {
          replacements: {
            userId,
            index: chunk.index,
            section: chunk.section,
            content: chunk.content,
            embedding: toVector(embeddings[chunk.index])
          },
          transaction
        }
      );
    }
  });

  return chunks.length;
};

const ensureResumeIndexed = async (userId) => {
  const [row] = await sequelize.query(
    `
    SELECT COUNT(*) AS count
    FROM "ResumeChunks"
    WHERE user_id = :userId AND embedding IS NOT NULL
    `,
    { replacements: { userId }, type: sequelize.QueryTypes.SELECT }
  );

  if (Number(row.count) > 0) return false;

  const profile = await ProfileResume.findOne({ where: { user_id: userId } });
  if (!profile) return false;

  await indexResume(userId, profile.parsed_text);
  return true;
};

const retrieveResumeChunks = (userId, queryEmbedding, k = 4) =>
  sequelize.query(
    `
    SELECT
      chunk_index,
      section,
      content,
      1 - (embedding <=> CAST(:embedding AS vector)) AS similarity
    FROM "ResumeChunks"
    WHERE user_id = :userId AND embedding IS NOT NULL
    ORDER BY embedding <=> CAST(:embedding AS vector)
    LIMIT :k
    `,
    {
      replacements: { userId, embedding: toVector(queryEmbedding), k },
      type: sequelize.QueryTypes.SELECT
    }
  );

const retrieveChunksForJob = (userId, jobId, k = 4) =>
  sequelize.query(
    `
    SELECT
      c.chunk_index,
      c.section,
      c.content,
      1 - (c.embedding <=> j.embedding) AS similarity
    FROM "ResumeChunks" c
    CROSS JOIN "JobListings" j
    WHERE c.user_id = :userId
      AND j.id = :jobId
      AND c.embedding IS NOT NULL
      AND j.embedding IS NOT NULL
    ORDER BY c.embedding <=> j.embedding
    LIMIT :k
    `,
    {
      replacements: { userId, jobId, k },
      type: sequelize.QueryTypes.SELECT
    }
  );

const retrieveJobs = (queryEmbedding, k = 5) =>
  sequelize.query(
    `
    SELECT
      j.id,
      j.title,
      j.description,
      j.location,
      j.job_type,
      j.salary,
      j.skills,
      1 - (j.embedding <=> CAST(:embedding AS vector)) AS similarity
    FROM "JobListings" j
    WHERE j.status = 'open' AND j.embedding IS NOT NULL
    ORDER BY j.embedding <=> CAST(:embedding AS vector)
    LIMIT :k
    `,
    {
      replacements: { embedding: toVector(queryEmbedding), k },
      type: sequelize.QueryTypes.SELECT
    }
  );

const retrieve = async (userId, question, { chunks = 4, jobs = 5 } = {}) => {
  const embedding = await getEmbedding(question);
  const [resumeChunks, matchingJobs] = await Promise.all([
    retrieveResumeChunks(userId, embedding, chunks),
    retrieveJobs(embedding, jobs)
  ]);
  return { resumeChunks, jobs: matchingJobs };
};

module.exports = {
  indexResume,
  clearResumeChunks,
  ensureResumeIndexed,
  retrieveResumeChunks,
  retrieveChunksForJob,
  retrieveJobs,
  retrieve
};