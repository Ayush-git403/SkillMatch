const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const JobCoach = sequelize.define('JobCoach', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  job_id: { type: DataTypes.INTEGER, allowNull: false },
  input_hash: { type: DataTypes.STRING(64), allowNull: false },
  result: { type: DataTypes.JSON, allowNull: false },
  model: { type: DataTypes.STRING, allowNull: true }
}, {
  timestamps: true,
  indexes: [{ unique: true, fields: ['user_id', 'job_id'] }]
});

module.exports = JobCoach;