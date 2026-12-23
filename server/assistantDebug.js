require("dotenv").config();
const { User } = require("./models");
const { answer } = require("./services/assistantService");

const run = async () => {
  const [email, ...rest] = process.argv.slice(2);
  const question = rest.join(" ").trim();
  if (!email || !question) {
    console.log('Usage: node assistantDebug.js <email> "your question"');
    process.exit(1);
  }

  const user = await User.findOne({ where: { email } });
  if (!user) throw new Error(`No user with email ${email}`);

  const started = Date.now();
  const result = await answer(user.id, question, []);

  console.log(`\nAnswer (${Date.now() - started} ms):\n${result.reply}\n`);
  console.log("Jobs:", JSON.stringify(result.jobs));
  console.log("Resume parts used:", JSON.stringify(result.sources));
  process.exit(0);
};

run().catch((err) => {
  console.error("ASSISTANT DEBUG FAILED:", err.message);
  process.exit(1);
});