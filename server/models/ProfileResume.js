const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ProfileResume = sequelize.define('ProfileResume', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  parsed_text: { type: DataTypes.TEXT, allowNull: false },
  original_file_name: { type: DataTypes.STRING, allowNull: true }
}, {
  timestamps: true,
  indexes: [{ unique: true, fields: ['user_id'] }]
});

module.exports = ProfileResume;
