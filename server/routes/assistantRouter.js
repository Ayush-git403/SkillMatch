const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');
const { assistantLimiter } = require('../middleware/rateLimiter');
const { chat } = require('../controllers/assistantController');

router.post('/chat', authMiddleware, roleMiddleware('applicant'), assistantLimiter, chat);

module.exports = router;