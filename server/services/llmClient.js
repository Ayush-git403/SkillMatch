const PROVIDERS = {
  mistral: {
    name: 'Mistral',
    url: 'https://api.mistral.ai/v1/chat/completions',
    keyEnv: 'MISTRAL_API_KEY',
    defaultModel: 'mistral-small-latest'
  },
  groq: {
    name: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    keyEnv: 'GROQ_API_KEY',
    defaultModel: 'llama-3.3-70b-versatile'
  }
};

const MAX_ATTEMPTS = 4;

class LlmError extends Error {
  constructor(message, status, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

const recentCalls = {};

const callLimit = (providerId) =>
  providerId === 'groq'
    ? Number(process.env.GROQ_RPM) || 20
    : Number(process.env.LLM_RPM) || 2;

const takeSlot = (providerId) => {
  const calls = (recentCalls[providerId] = recentCalls[providerId] || []);
  const now = Date.now();

  while (calls.length && now - calls[0] > 60000) {
    calls.shift();
  }

  if (calls.length >= callLimit(providerId)) {
    const wait = Math.max(1, Math.ceil((60000 - (now - calls[0])) / 1000));
    throw new LlmError(
      `The AI assistant is busy. Try again in about ${wait} seconds`,
      429,
      wait
    );
  }

  calls.push(now);
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getProvider = (override) => {
  const id = String(override || process.env.LLM_PROVIDER || 'mistral').toLowerCase();
  return PROVIDERS[id]
    ? { id, ...PROVIDERS[id] }
    : { id: 'mistral', ...PROVIDERS.mistral };
};

const getModel = (provider, modelOverride, providerOverride) =>
  modelOverride ||
  (providerOverride
    ? provider.defaultModel
    : process.env.LLM_MODEL || provider.defaultModel);

const retryDelay = (response, attempt) => {
  const header = response ? Number(response.headers.get('retry-after')) : NaN;
  if (Number.isFinite(header) && header >= 0) return Math.min(header, 15) * 1000;
  return 2000 * 2 ** attempt;
};

const rateLimitInfo = (response) => {
  if (typeof response.headers.entries !== 'function') return '';
  const found = [...response.headers.entries()]
    .filter(([name]) => name === 'retry-after' || name.startsWith('x-ratelimit'))
    .map(([name, value]) => `${name}=${value}`);
  return found.length ? ` [${found.join(', ')}]` : '';
};

async function chat({
  messages,
  json = false,
  temperature = 0.2,
  maxTokens = 800,
  timeoutMs = 30000,
  provider: providerOverride,
  model: modelOverride,
}) {
  const provider = getProvider(providerOverride);
  const apiKey = process.env[provider.keyEnv];

  if (!apiKey) {
    throw new LlmError(`${provider.keyEnv} is not set in environment`, 500);
  }

  takeSlot(provider.id);

  const body = {
    model: getModel(provider, modelOverride, providerOverride),
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (json) body.response_format = { type: 'json_object' };

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const lastAttempt = attempt === MAX_ATTEMPTS - 1;

    try {
      const response = await fetch(provider.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;
        if (typeof content !== 'string' || !content.trim()) {
          throw new LlmError('The model returned an empty answer', 502);
        }
        return {
          content: content.trim(),
          usage: data.usage || null,
          model: body.model,
          provider: provider.name,
        };
      }

      const retryable = response.status === 429 || response.status >= 500;
      if (retryable && !lastAttempt) {
        await sleep(retryDelay(response, attempt));
        continue;
      }

      const errorBody = (await response.text()).slice(0, 300);
      const limits = response.status === 429 ? rateLimitInfo(response) : '';
      throw new LlmError(
        `${provider.name} chat request failed (${response.status}): ${errorBody}${limits}`,
        response.status === 429 ? 429 : 502
      );
    } catch (err) {
      if (err instanceof LlmError) throw err;
      if (err.name === 'AbortError') {
        if (!lastAttempt) continue;
        throw new LlmError('The model took too long to answer', 504);
      }
      if (!lastAttempt) {
        await sleep(retryDelay(null, attempt));
        continue;
      }
      throw new LlmError(`Could not reach the model: ${err.message}`, 502);
    } finally {
      clearTimeout(timer);
    }
  }
}

const parseJson = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
};

async function chatJson(options) {
  const result = await chat({ ...options, json: true });
  const data = parseJson(result.content);
  if (!data || typeof data !== 'object') {
    throw new LlmError('The model returned an answer that could not be read', 502);
  }
  return { data, usage: result.usage, model: result.model, provider: result.provider };
}

module.exports = { chat, chatJson, LlmError };