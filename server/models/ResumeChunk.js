const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ResumeChunk = sequelize.define('ResumeChunk', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  chunk_index: { type: DataTypes.INTEGER, allowNull: false },
  section: { type: DataTypes.STRING, allowNull: true },
  content: { type: DataTypes.TEXT, allowNull: false }
}, {
  timestamps: true,
  indexes: [{ fields: ['user_id'] }]
});

module.exports = ResumeChunk;