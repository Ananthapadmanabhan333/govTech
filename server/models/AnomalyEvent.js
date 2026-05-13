const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AnomalyEvent = sequelize.define('AnomalyEvent', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    anomalyType: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'e.g., CATEGORY_SPIKE, LOCATION_SPIKE'
    },
    anomalyFlag: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    severity: {
        type: DataTypes.ENUM('LOW', 'MEDIUM', 'HIGH'),
        defaultValue: 'MEDIUM'
    }
}, {
    timestamps: true,
    paranoid: true,
    indexes: [
        { fields: ['anomalyType'] },
        { fields: ['severity'] },
        { fields: ['createdAt'] }
    ]
});

module.exports = AnomalyEvent;
