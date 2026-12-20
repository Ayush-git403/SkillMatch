const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const { resumeUploadLimiter } = require('../middleware/rateLimiter');
const { handleResumeFile } = require('../middleware/uploadResume');
const { getMyResume, saveMyResume } = require('../controllers/profileController');

router.get('/resume', authMiddleware, roleMiddleware('applicant'), getMyResume);
router.post(
  '/resume',
  authMiddleware,
  roleMiddleware('applicant'),
  resumeUploadLimiter,
  handleResumeFile,
  saveMyResume
);

module.exports = router;
