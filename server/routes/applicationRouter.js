const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const { resumeUploadLimiter } = require('../middleware/rateLimiter');
const {
  applyToJob,
  getMyApplications,
  getJobApplications,
  updateApplicationStatus
} = require('../controllers/applicationController');
const { uploadResume } = require('../controllers/Resumecontroller');
const { handleResumeFile } = require('../middleware/uploadResume');

// Applicant only
router.post('/', authMiddleware, roleMiddleware('applicant'), applyToJob);
router.get('/my', authMiddleware, roleMiddleware('applicant'), getMyApplications);
// Order matters: auth, role, then the limiter (needs req.user), then the file parse.
router.post(
  '/:id/resume',
  authMiddleware,
  roleMiddleware('applicant'),
  resumeUploadLimiter,
  handleResumeFile,
  uploadResume
);

// Employer only
router.get('/job/:job_id', authMiddleware, roleMiddleware('employer'), getJobApplications);
router.patch('/:id', authMiddleware, roleMiddleware('employer'), updateApplicationStatus);

module.exports = router;