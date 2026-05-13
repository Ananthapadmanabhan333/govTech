const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const GovernanceStressIndex = sequelize.define('GovernanceStressIndex', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    districtId: { type: DataTypes.INTEGER, allowNull: false },
    districtName: { type: DataTypes.STRING, allowNull: false },
    gsiScore: { type: DataTypes.FLOAT, allowNull: false, comment: '0-100 composite governance stress score' },
    riskBand: { type: DataTypes.ENUM('Green', 'Yellow', 'Orange', 'Red'), defaultValue: 'Green' },
    dominantFactor: { type: DataTypes.STRING },
    complaintGrowthRate: { type: DataTypes.FLOAT },
    slaBreachRate: { type: DataTypes.FLOAT },
    escalationFrequency: { type: DataTypes.FLOAT },
    repeatComplaintDensity: { type: DataTypes.FLOAT },
    calculatedAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW }
}, { timestamps: true });

module.exports = GovernanceStressIndex;
