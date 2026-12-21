require("dotenv").config();
const { User, ProfileResume } = require("./models");
const { getEmbedding } = require("./services/embeddingClient");
const {
  ensureResumeIndexed,
  retrieveResumeChunks,
  retrieveJobs,
} = require("./services/ragService");

const run = async () => {
  const [email, ...rest] = process.argv.slice(2);
  const question = rest.join(" ").trim();
  if (!email || !question) {
    console.log('Usage: node ragDebug.js <email> "your question"');
    process.exit(1);
  }

  const user = await User.findOne({ where: { email } });
  if (!user) throw new Error(`No user with email ${email}`);

  const profile = await ProfileResume.findOne({ where: { user_id: user.id } });
  if (!profile) {
    console.log(
      "\nThis user has no saved resume. Upload one in the app first (Your resume card), then run this again.",
    );
  } else {
    const indexed = await ensureResumeIndexed(user.id);
    if (indexed) console.log("Resume was not indexed yet, indexed it now.");
  }

  const embedding = await getEmbedding(question);
  const [chunks, jobs] = await Promise.all([
    retrieveResumeChunks(user.id, embedding, 4),
    retrieveJobs(embedding, 5),
  ]);

  console.log("\nResume chunks:");
  console.table(
    chunks.map((c) => ({
      section: c.section,
      similarity: Number(Number(c.similarity).toFixed(3)),
      text: c.content.slice(0, 80).replace(/\n/g, " "),
    })),
  );

  console.log("Jobs:");
  console.table(
    jobs.map((j) => ({
      title: j.title,
      location: j.location,
      similarity: Number(Number(j.similarity).toFixed(3)),
    })),
  );
  process.exit(0);
};

run().catch((err) => {
  console.error("RAG DEBUG FAILED:", err.message);
  process.exit(1);
});