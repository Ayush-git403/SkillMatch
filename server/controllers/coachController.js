const { LlmError } = require('../services/llmClient');
const { getCachedCoaching, generateCoaching, CoachError } = require('../services/coachService');

const parseJobId = (req) => {
  const jobId = Number.parseInt(req.params.jobId, 10);
  return Number.isInteger(jobId) && jobId > 0 ? jobId : null;
};

const sendError = (res, err, label) => {
  if (err instanceof CoachError) {
    return res.status(err.status).json({ message: err.message });
  }

  if (err instanceof LlmError) {
    if (err.status === 429) {
      return res.status(429).json({
        message: err.retryAfter
          ? err.message
          : 'The AI assistant is busy. Try again in a minute',
        retry_after: err.retryAfter || 60
      });
    }
    console.error(label, err.message);
    return res.status(503).json({
      message: 'The AI assistant is unavailable right now. Try again later'
    });
  }

  console.error(label, err);
  return res.status(500).json({ message: 'Server error' });
};

const getJobCoaching = async (req, res) => {
  const jobId = parseJobId(req);
  if (!jobId) return res.status(400).json({ message: 'Invalid job id' });

  try {
    const coaching = await getCachedCoaching(req.user.id, jobId);
    res.json({ coaching });
  } catch (err) {
    sendError(res, err, 'GET COACHING ERROR:');
  }
};

const createJobCoaching = async (req, res) => {
  const jobId = parseJobId(req);
  if (!jobId) return res.status(400).json({ message: 'Invalid job id' });

  try {
    const coaching = await generateCoaching(req.user.id, jobId);
    res.json({ coaching });
  } catch (err) {
    sendError(res, err, 'CREATE COACHING ERROR:');
  }
};

module.exports = { getJobCoaching, createJobCoaching };