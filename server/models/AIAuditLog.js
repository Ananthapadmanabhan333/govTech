const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AIAuditLog = sequelize.define('AIAuditLog', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    grievanceId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        comment: 'FK to Grievance'
    },
    actionType: {
        type: DataTypes.STRING,
        allowNull: false,
        comment: 'e.g., CLASSIFICATION, OVERRIDE, DUPLICATE_FLAG'
    },
    officerId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'User ID of the officer who performed the override'
    },
    previousValue: {
        type: DataTypes.JSON,
        allowNull: true
    },
    newValue: {
        type: DataTypes.JSON,
        allowNull: true
    }
}, {
    timestamps: true,
    paranoid: true,
    indexes: [
        { fields: ['grievanceId'] },
        { fields: ['officerId'] },
        { fields: ['actionType'] },
        { fields: ['createdAt'] }
    ]
});

module.exports = AIAuditLog;
