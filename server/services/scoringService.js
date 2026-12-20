const { getEmbedding } = require("./embeddingClient");
const { Resume, Score, Application, JobListing, sequelize } = require("../models");

const SEMANTIC_LOW = 0.65;
const SEMANTIC_HIGH = 0.85;
const SKILL_WEIGHT = 0.6;

const ALIASES = {
  "node.js": ["nodejs", "node js", "node"],
  react: ["reactjs", "react.js", "react js"],
  "next.js": ["nextjs", "next js"],
  express: ["expressjs", "express.js"],
  postgresql: ["postgres", "psql"],
  mongodb: ["mongo"],
  javascript: ["js"],
  typescript: ["ts"],
  sql: ["postgresql", "postgres", "mysql", "sqlite", "t-sql"],
  "rest api": ["rest", "restful", "rest apis", "restful api", "restful apis"],
  git: ["github", "gitlab"],
  kubernetes: ["k8s"],
  "machine learning": ["ml"],
  "scikit-learn": ["sklearn", "scikit learn"],
  tensorflow: ["tf"],
  aws: ["amazon web services", "ec2"],
  "ci/cd": ["cicd", "ci cd", "github actions", "jenkins"],
  "power bi": ["powerbi"],
  "spring boot": ["springboot", "spring"],
  "user research": ["ux research"],
};

function parseSkills(value) {
  let list = [];
  if (Array.isArray(value)) {
    list = value;
  } else if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      list = Array.isArray(parsed) ? parsed : [value];
    } catch {
      list = value.split(",");
    }
  }
  const seen = new Set();
  return list
    .map((skill) => String(skill).trim())
    .filter((skill) => {
      const key = skill.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mentions(resumeLower, term) {
  const pattern = new RegExp(
    `(?:^|[^a-z0-9+#.])${escapeRegex(term)}(?![a-z0-9+#])`,
  );
  return pattern.test(resumeLower);
}

function skillCoverage(resumeText, skills) {
  const resumeLower = String(resumeText || "").toLowerCase();
  const list = parseSkills(skills);
  const matched = list.filter((skill) => {
    const key = skill.toLowerCase();
    const terms = [key, ...(ALIASES[key] || [])];
    return terms.some((term) => mentions(resumeLower, term));
  });
  return { matched, total: list.length };
}

function missingSkills(skills, matched) {
  const have = new Set((matched || []).map((skill) => String(skill).toLowerCase()));
  return parseSkills(skills).filter((skill) => !have.has(skill.toLowerCase()));
}

function parseVector(text) {
  if (!text) return null;
  try {
    const vector = JSON.parse(text);
    return Array.isArray(vector) ? vector : null;
  } catch {
    return null;
  }
}

async function loadStoredEmbeddings(applicationId) {
  const [row] = await sequelize.query(
    `
    SELECT
      CAST(j.embedding AS text) AS job_embedding,
      CAST(p.embedding AS text) AS resume_embedding,
      p.parsed_text AS profile_text
    FROM "Applications" a
    JOIN "JobListings" j ON j.id = a.job_id
    LEFT JOIN "ProfileResumes" p ON p.user_id = a.applicant_id
    WHERE a.id = :applicationId
    `,
    { replacements: { applicationId }, type: sequelize.QueryTypes.SELECT },
  );
  return row || {};
}

function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

function semanticScale(similarity) {
  const scaled = (similarity - SEMANTIC_LOW) / (SEMANTIC_HIGH - SEMANTIC_LOW);
  return Math.max(0, Math.min(1, scaled));
}

function combineScore(similarity, coverage) {
  const semantic = semanticScale(similarity);
  if (!coverage.total) return Math.round(semantic * 100);
  const skills = coverage.matched.length / coverage.total;
  return Math.round(
    100 * (SKILL_WEIGHT * skills + (1 - SKILL_WEIGHT) * semantic),
  );
}

async function scoreApplication(applicationId) {
  const resume = await Resume.findOne({
    where: { application_id: applicationId },
  });
  if (!resume)
    throw new Error(`No resume found for application ${applicationId}`);

  const application = await Application.findByPk(applicationId, {
    include: [{ model: JobListing, as: "job" }],
  });
  if (!application) throw new Error(`Application ${applicationId} not found`);
  if (!application.job)
    throw new Error(`Application ${applicationId} has no linked job`);

  const [score] = await Score.findOrCreate({
    where: { application_id: applicationId },
    defaults: { status: "processing" },
  });
  await score.update({ status: "processing", error_message: null });

  try {
    const resumeText = resume.parsed_text;
    if (!resumeText) throw new Error("Resume has no extracted text");

    const skills = parseSkills(application.job.skills);
    const jobText = [
      application.job.title,
      application.job.description,
      skills.length ? `Skills: ${skills.join(", ")}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const stored = await loadStoredEmbeddings(applicationId);
    const storedResume =
      stored.profile_text === resumeText
        ? parseVector(stored.resume_embedding)
        : null;
    const storedJob = parseVector(stored.job_embedding);

    const [resumeEmbedding, jobEmbedding] = await Promise.all([
      storedResume || getEmbedding(resumeText),
      storedJob || getEmbedding(jobText),
    ]);

    const similarity = cosineSimilarity(resumeEmbedding, jobEmbedding);
    const coverage = skillCoverage(resumeText, skills);
    const fitScore = combineScore(similarity, coverage);

    await score.update({
      status: "done",
      fit_score: fitScore,
      raw_similarity: similarity,
      matched_skills: coverage.matched,
    });

    return score;
  } catch (err) {
    await score.update({ status: "failed", error_message: err.message });
    throw err;
  }
}

module.exports = {
  scoreApplication,
  cosineSimilarity,
  parseSkills,
  skillCoverage,
  missingSkills,
  semanticScale,
  combineScore,
};