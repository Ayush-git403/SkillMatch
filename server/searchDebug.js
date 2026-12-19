require("dotenv").config();
const { sequelize } = require("./models");
const { getEmbedding } = require("./services/embeddingClient");

const run = async () => {
  const query = process.argv.slice(2).join(" ").trim();
  if (!query) {
    console.log('Usage: node searchDebug.js "your search"');
    process.exit(1);
  }

  const embedding = await getEmbedding(query);
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const rows = await sequelize.query(
    `
    SELECT
      j.title,
      1 - (j.embedding <=> CAST(:embedding AS vector)) AS similarity,
      CONCAT_WS(' ', j.title, CAST(j.skills AS text)) ~* :pattern AS keyword
    FROM "JobListings" j
    WHERE j.status = 'open' AND j.embedding IS NOT NULL
    ORDER BY j.embedding <=> CAST(:embedding AS vector)
    `,
    {
      replacements: {
        embedding: `[${embedding.join(",")}]`,
        pattern: `(^|[^[:alnum:]])${escaped}([^[:alnum:]]|$)`,
      },
      type: sequelize.QueryTypes.SELECT,
    },
  );

  const top = Number(rows[0]?.similarity || 0);
  const gap = Number(process.env.SEARCH_GAP) || 0.06;
  const min = Number(process.env.SEARCH_MIN_SIMILARITY) || 0.45;
  const cutoff = Math.max(min, top - gap);

  console.table(
    rows.map((row) => ({
      title: row.title,
      similarity: Number(Number(row.similarity).toFixed(3)),
      keyword: row.keyword,
      shown: row.keyword || Number(row.similarity) >= cutoff,
    })),
  );
  console.log("cutoff:", cutoff.toFixed(3));
  process.exit(0);
};

run().catch((err) => {
  console.error("SEARCH DEBUG FAILED:", err.message);
  process.exit(1);
});