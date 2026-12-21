const MISTRAL_EMBEDDINGS_URL = 'https://api.mistral.ai/v1/embeddings';
const EMBEDDING_MODEL = 'mistral-embed';
const MAX_ATTEMPTS = 4;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const retryDelay = (response, attempt) => {
  const header = Number(response.headers.get('retry-after'));
  if (Number.isFinite(header) && header >= 0) return Math.min(header, 10) * 1000;
  return 1000 * 2 ** attempt;
};

async function requestEmbeddings(inputs) {
  if (!process.env.MISTRAL_API_KEY) {
    throw new Error('MISTRAL_API_KEY is not set in environment');
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const response = await fetch(MISTRAL_EMBEDDINGS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ input: inputs, model: EMBEDDING_MODEL }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.data
        .slice()
        .sort((a, b) => a.index - b.index)
        .map((item) => item.embedding);
    }

    const retryable = response.status === 429 || response.status >= 500;
    if (retryable && attempt < MAX_ATTEMPTS - 1) {
      await sleep(retryDelay(response, attempt));
      continue;
    }

    const errorBody = await response.text();
    throw new Error(`Mistral embeddings request failed (${response.status}): ${errorBody}`);
  }
}

async function getEmbedding(text) {
  const [embedding] = await requestEmbeddings([String(text).slice(0, 8000)]);
  return embedding;
}

async function getEmbeddings(texts) {
  if (!texts.length) return [];
  return requestEmbeddings(texts.map((text) => String(text).slice(0, 8000)));
}

module.exports = { getEmbedding, getEmbeddings };