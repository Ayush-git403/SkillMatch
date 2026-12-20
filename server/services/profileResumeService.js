const { Resume, Score, ProfileResume, sequelize } = require('../models');

const copyToApplication = async (applicationId, text, fileName) => {
  const [resume] = await Resume.findOrCreate({
    where: { application_id: applicationId },
    defaults: { parsed_text: text, original_file_name: fileName }
  });
  await resume.update({ parsed_text: text, original_file_name: fileName });

  const [score] = await Score.findOrCreate({
    where: { application_id: applicationId },
    defaults: { status: 'pending' }
  });
  await score.update({
    status: 'pending',
    fit_score: null,
    raw_similarity: null,
    matched_skills: null,
    error_message: null
  });
};

const getProfileResume = (userId) =>
  ProfileResume.findOne({ where: { user_id: userId } });

const loadProfileForMatching = async (userId) => {
  const [row] = await sequelize.query(
    `
    SELECT parsed_text, CAST(embedding AS text) AS embedding
    FROM "ProfileResumes"
    WHERE user_id = :userId AND embedding IS NOT NULL
    `,
    { replacements: { userId }, type: sequelize.QueryTypes.SELECT }
  );
  return row || null;
};

const countProcessingScores = async (userId) => {
  const [row] = await sequelize.query(
    `
    SELECT COUNT(*) AS count
    FROM "Scores" s
    JOIN "Applications" a ON a.id = s.application_id
    WHERE a.applicant_id = :userId AND s.status = 'processing'
    `,
    { replacements: { userId }, type: sequelize.QueryTypes.SELECT }
  );
  return Number(row.count);
};

module.exports = {
  copyToApplication,
  getProfileResume,
  loadProfileForMatching,
  countProcessingScores
};
