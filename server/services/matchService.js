const { sequelize } = require('../models');
const { combineScore, skillCoverage, missingSkills } = require('./scoringService');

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
      type: sequelize.QueryTypes.SELECT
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

module.exports = { attachMatch };