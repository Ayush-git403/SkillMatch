require("dotenv").config();
const { sequelize, Resume } = require("./models");
const { getEmbedding } = require("./services/embeddingClient");
const {
  parseSkills,
  skillCoverage,
  combineScore,
} = require("./services/scoringService");

const run = async () => {
  const applicationId = process.argv[2];
  if (!applicationId) {
    console.log("Usage: node calibrateScores.js <applicationId>");
    process.exit(1);
  }

  const resume = await Resume.findOne({
    where: { application_id: applicationId },
  });
  if (!resume || !resume.parsed_text) {
    throw new Error(`No parsed resume for application ${applicationId}`);
  }

  const embedding = await getEmbedding(resume.parsed_text);

  const jobs = await sequelize.query(
    `
    SELECT id, title, skills,
           1 - (embedding <=> CAST(:embedding AS vector)) AS similarity
    FROM "JobListings"
    WHERE embedding IS NOT NULL
    `,
    {
      replacements: { embedding: `[${embedding.join(",")}]` },
      type: sequelize.QueryTypes.SELECT,
    },
  );

  const rows = jobs
    .map((job) => {
      const similarity = Number(job.similarity);
      const coverage = skillCoverage(resume.parsed_text, parseSkills(job.skills));
      return {
        title: job.title,
        cosine: Number(similarity.toFixed(3)),
        skills: `${coverage.matched.length}/${coverage.total}`,
        oldScore: Math.round(Math.max(0, Math.min(1, similarity)) * 100),
        newScore: combineScore(similarity, coverage),
      };
    })
    .sort((a, b) => b.newScore - a.newScore);

  console.table(rows);
  process.exit(0);
};

run().catch((err) => {
  console.error("CALIBRATION FAILED:", err.message);
  process.exit(1);
});