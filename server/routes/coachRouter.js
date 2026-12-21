const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const { coachLimiter } = require('../middleware/rateLimiter');
const { getJobCoaching, createJobCoaching } = require('../controllers/coachController');

router.get('/jobs/:jobId', authMiddleware, roleMiddleware('applicant'), getJobCoaching);
router.post(
  '/jobs/:jobId',
  authMiddleware,
  roleMiddleware('applicant'),
  coachLimiter,
  createJobCoaching
);

module.exports = router;