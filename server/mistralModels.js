require("dotenv").config();

const key = process.env.MISTRAL_API_KEY;

const limits = (res) =>
  [...res.headers.entries()]
    .filter(([name]) => name === "retry-after" || name.startsWith("x-ratelimit"))
    .map(([name, value]) => `${name}=${value}`)
    .join(", ");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const run = async () => {
  if (!key) throw new Error("MISTRAL_API_KEY is not set");

  const list = await fetch("https://api.mistral.ai/v1/models", {
    headers: { Authorization: `Bearer ${key}` },
  });
  if (!list.ok) throw new Error(`Could not list models (${list.status})`);

  const data = await list.json();
  const chatModels = (data.data || [])
    .filter((model) => model.capabilities?.completion_chat)
    .map((model) => model.id);

  console.log("Chat models on this key:", chatModels.join(", "), "\n");

  const candidates = [
    "open-mistral-nemo",
    "ministral-8b-latest",
    "ministral-3b-latest",
    "mistral-small-latest",
    "mistral-medium-latest",
    "mistral-large-latest",
  ].filter((model) => chatModels.includes(model));

  for (const model of candidates) {
    const res = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 5,
        messages: [{ role: "user", content: "Say ok" }],
      }),
    });
    console.log(model.padEnd(24), res.status, limits(res));
    await sleep(1300);
  }
  process.exit(0);
};

run().catch((err) => {
  console.error("MODEL CHECK FAILED:", err.message);
  process.exit(1);
});