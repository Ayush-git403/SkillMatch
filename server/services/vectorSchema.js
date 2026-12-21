const { sequelize } = require('../models');

const EMBEDDING_DIMENSIONS = 1024;

const ensureVectorSchema = async () => {
  try {
    await sequelize.query('CREATE EXTENSION IF NOT EXISTS vector');
    await sequelize.query(
      `ALTER TABLE "JobListings" ADD COLUMN IF NOT EXISTS embedding vector(${EMBEDDING_DIMENSIONS})`
    );
    await sequelize.query(
      `ALTER TABLE "ProfileResumes" ADD COLUMN IF NOT EXISTS embedding vector(${EMBEDDING_DIMENSIONS})`
    );
    await sequelize.query(
      `ALTER TABLE "ResumeChunks" ADD COLUMN IF NOT EXISTS embedding vector(${EMBEDDING_DIMENSIONS})`
    );
    console.log('Vector columns ready');
  } catch (err) {
    console.error('Could not prepare vector columns:', err.message);
  }
};

module.exports = { ensureVectorSchema, EMBEDDING_DIMENSIONS };