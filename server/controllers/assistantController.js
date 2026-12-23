const { LlmError } = require('../services/llmclient');
const { answer, AssistantError } = require('../services/assistantService');

const sendError = (res, err) => {
  if (err instanceof AssistantError) {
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
    console.error('ASSISTANT LLM ERROR:', err.message);
    return res.status(503).json({
      message: 'The AI assistant is unavailable right now. Try again later'
    });
  }

  console.error('ASSISTANT ERROR:', err);
  return res.status(500).json({ message: 'Server error' });
};

const chat = async (req, res) => {
  const { message, history } = req.body || {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ message: 'Type a question first' });
  }

  try {
    const result = await answer(req.user.id, message, history);
    res.json(result);
  } catch (err) {
    sendError(res, err);
  }
};

module.exports = { chat };