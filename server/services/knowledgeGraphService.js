const { Grievance, KnowledgeGraphEdge, Department, User, GrievanceCategory } = require('../models');

/**
 * After a grievance is resolved, build knowledge graph edges linking:
 * Complaint → Category → Location → Officer → Department → Resolution → SLA Status
 */
const buildGrievanceEdges = async (grievanceBody) => {
    if (!KnowledgeGraphEdge) return;
    try {
        // Fetch full grievance with submitter and category to get IDs
        const grievance = await Grievance.findByPk(grievanceBody.id, {
            include: [
                { model: User, as: 'submitter', attributes: ['id', 'jurisdictionId'] },
                { model: Department, attributes: ['id', 'name'] }
            ]
        });

        if (!grievance) return;

        const edges = [
            // Complaint → Category (Shared Node via grievanceCategoryId)
            grievance.grievanceCategoryId && {
                from: 'Grievance', fid: grievance.id,
                to: 'Category', tid: grievance.grievanceCategoryId,
                rel: 'BELONGS_TO'
            },
            // Complaint → Location (Shared Node via jurisdictionId)
            grievance.submitter?.jurisdictionId && {
                from: 'Grievance', fid: grievance.id,
                to: 'Jurisdiction', tid: grievance.submitter.jurisdictionId,
                rel: 'LOCATED_IN'
            },
            // Complaint → Department (Shared Node)
            grievance.departmentId && {
                from: 'Grievance', fid: grievance.id,
                to: 'Department', tid: grievance.departmentId,
                rel: 'HANDLED_BY'
            },
            // Complaint → Officer (Shared Node)
            grievance.assignedTo && {
                from: 'Grievance', fid: grievance.id,
                to: 'Officer', tid: grievance.assignedTo,
                rel: 'ASSIGNED_TO'
            },
            // Complaint → Resolution (Unique Node per resolution)
            grievance.status === 'Resolved' && {
                from: 'Grievance', fid: grievance.id,
                to: 'Resolution', tid: grievance.id,
                rel: 'RESOLVED_AS'
            },
            // Complaint → SLA (Shared Node concept for SLA performance)
            {
                from: 'Grievance', fid: grievance.id,
                to: 'SLA_Tier', tid: grievance.id,
                rel: 'UNDER_SLA',
                weight: grievance.slaRiskFlag ? 2.0 : 1.0
            }
        ].filter(Boolean);

        await Promise.all(edges.map(e => KnowledgeGraphEdge.create({
            fromEntityType: e.from,
            fromEntityId: e.fid,
            toEntityType: e.to,
            toEntityId: e.tid,
            relationshipType: e.rel,
            weight: e.weight || 1.0,
            grievanceId: grievance.id
        }).catch(err => console.error(`[KG] Edge create error link ${e.rel}:`, err.message))));

        console.log(`[KG] Built ${edges.length} shared entities for Grievance #${grievance.id}`);
    } catch (err) {
        console.error('[KG] Edge construction flow failed:', err.message);
    }
};

module.exports = { buildGrievanceEdges };
