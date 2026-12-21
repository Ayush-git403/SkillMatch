const { Application, ProfileResume, sequelize } = require('../models');
const { getEmbedding } = require('../services/embeddingClient');
const { extractResumeText, ResumeError } = require('../services/resumeParser');
const { copyToApplication, countProcessingScores } = require('../services/profileResumeService');
const { kick } = require('../services/scoreQueue');
const { indexResume, clearResumeChunks } = require('../services/ragService');

const getMyResume = async (req, res) => {
  try {
    const resume = await ProfileResume.findOne({
      where: { user_id: req.user.id },
      attributes: ['original_file_name', 'updatedAt']
    });

    res.json({ resume });
  } catch (err) {
    console.error('GET PROFILE RESUME ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

const saveMyResume = async (req, res) => {
  try {
    const userId = req.user.id;
    const text = await extractResumeText(req.file);

    if ((await countProcessingScores(userId)) > 0) {
      return res.status(409).json({
        message: 'Your resume is still being analysed. Try again in a moment.'
      });
    }

    const embedding = await getEmbedding(text);

    const [profile] = await ProfileResume.findOrCreate({
      where: { user_id: userId },
      defaults: { parsed_text: text, original_file_name: req.file.originalname }
    });
    await profile.update({
      parsed_text: text,
      original_file_name: req.file.originalname
    });

    await sequelize.query(
      `
      UPDATE "ProfileResumes"
      SET embedding = CAST(:embedding AS vector)
      WHERE user_id = :userId
      `,
      {
        replacements: { embedding: `[${embedding.join(',')}]`, userId }
      }
    );

    const applications = await Application.findAll({
      where: { applicant_id: userId },
      attributes: ['id']
    });

    for (const application of applications) {
      await copyToApplication(application.id, text, req.file.originalname);
    }

    kick();

    await clearResumeChunks(userId);
    try {
      await indexResume(userId, text);
    } catch (indexError) {
      console.error('INDEX RESUME ERROR:', indexError.message);
    }

    const saved = await ProfileResume.findOne({
      where: { user_id: userId },
      attributes: ['original_file_name', 'updatedAt']
    });

    res.status(201).json({
      message: 'Resume saved',
      resume: saved,
      applications_updated: applications.length
    });
  } catch (err) {
    if (err instanceof ResumeError) {
      return res.status(err.status).json({ message: err.message });
    }
    console.error('SAVE PROFILE RESUME ERROR:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

module.exports = { getMyResume, saveMyResume };