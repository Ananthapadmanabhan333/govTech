const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Stores the governance knowledge graph: Complaint → Category → Location → Officer → Dept → Resolution → SLA
const KnowledgeGraphEdge = sequelize.define('KnowledgeGraphEdge', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    fromEntityType: { type: DataTypes.STRING, allowNull: false },
    fromEntityId: { type: DataTypes.INTEGER, allowNull: false },
    toEntityType: { type: DataTypes.STRING, allowNull: false },
    toEntityId: { type: DataTypes.INTEGER, allowNull: false },
    relationshipType: {
        type: DataTypes.ENUM('BELONGS_TO', 'LOCATED_IN', 'ASSIGNED_TO', 'HANDLED_BY', 'RESOLVED_AS', 'UNDER_SLA'),
        allowNull: false
    },
    weight: { type: DataTypes.FLOAT, defaultValue: 1.0, comment: 'Edge strength for pattern analysis' },
    grievanceId: { type: DataTypes.INTEGER, allowNull: true }
}, {
    timestamps: true,
    indexes: [
        { fields: ['fromEntityType', 'fromEntityId'] },
        { fields: ['toEntityType', 'toEntityId'] },
        { fields: ['grievanceId'] }
    ]
});

module.exports = KnowledgeGraphEdge;
