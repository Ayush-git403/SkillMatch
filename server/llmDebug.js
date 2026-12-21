require("dotenv").config();
const { chat, chatJson } = require("./services/llmclient");

const run = async () => {
  const started = Date.now();
  const text = await chat({
    messages: [{ role: "user", content: "Reply with the single word: ready" }],
    maxTokens: 10,
  });
  console.log(
    "chat:",
    text.content,
    `(${text.provider} ${text.model}, ${Date.now() - started} ms)`,
  );

  const json = await chatJson({
    messages: [
      {
        role: "user",
        content:
          'Return a JSON object with a "skills" array containing three programming languages.',
      },
    ],
    maxTokens: 80,
  });
  console.log("json:", JSON.stringify(json.data), "usage:", json.usage);
  process.exit(0);
};

run().catch((err) => {
  console.error("LLM DEBUG FAILED:", err.message);
  process.exit(1);
});