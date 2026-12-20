const { Application, Score } = require('../models');
const { kick } = require('../services/scoreQueue');
const { extractResumeText, ResumeError } = require('../services/resumeParser');
const { copyToApplication } = require('../services/profileResumeService');

const uploadResume = async (req, res) => {
  try {
    const text = await extractResumeText(req.file);

    const application = await Application.findByPk(req.params.id);
    if (!application) return res.status(404).json({ message: 'Application not found' });
    if (application.applicant_id !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const existingScore = await Score.findOne({ where: { application_id: application.id } });
    if (existingScore && existingScore.status === 'processing') {
      return res.status(409).json({ message: 'Your resume is still being analysed. Try again in a moment.' });
    }

    await copyToApplication(application.id, text, req.file.originalname);

    kick();

    res.status(201).json({
      message: 'Resume received',
      resume: { original_file_name: req.file.originalname }
    });
  } catch (err) {
    if (err instanceof ResumeError) {
      return res.status(err.status).json({ message: err.message });
    }
    console.error('UPLOAD RESUME ERROR:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

module.exports = { uploadResume };
