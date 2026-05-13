const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const EarlyWarning = sequelize.define('EarlyWarning', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    districtId: { type: DataTypes.INTEGER, allowNull: false },
    districtName: { type: DataTypes.STRING },
    riskLevel: { type: DataTypes.ENUM('Low', 'Medium', 'High', 'Critical'), defaultValue: 'Low' },
    riskProbability: { type: DataTypes.FLOAT },
    predictedIssueType: { type: DataTypes.STRING },
    recommendedAction: { type: DataTypes.TEXT },
    weekOf: { type: DataTypes.DATEONLY, defaultValue: DataTypes.NOW }
}, { timestamps: true });

module.exports = EarlyWarning;
