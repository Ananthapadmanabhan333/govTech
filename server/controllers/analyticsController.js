const { Grievance, Department, User, Jurisdiction, ActionLog, GovernanceStressIndex } = require('../models');
const { Op } = require('sequelize');
const Sequelize = require('sequelize');

exports.getGovernanceStats = async (req, res) => {
    try {
        const { role, id, departmentId, jurisdictionId } = req.user;
        let grievanceFilter = {};
        let userFilter = {}; // To filter by submitter's jurisdiction

        // 1. Citizen: Only own grievances
        if (role === 'Citizen') {
            grievanceFilter.userId = id;
        }
        // 2. Dept Officials: Only own Department
        else if (role === 'Department Officer' || role === 'Department Head') {
            if (!departmentId) return res.status(403).json({ error: 'Officer not assigned to a department' });
            grievanceFilter.departmentId = departmentId;
        }
        // 3. Geographic Admins (State/District)
        else if (role === 'StateAdmin') {
            if (jurisdictionId) {
                const childJurisdictions = await Jurisdiction.findAll({ where: { parentId: jurisdictionId } });
                const ids = childJurisdictions.map(j => j.id).concat(jurisdictionId);
                userFilter.jurisdictionId = { [Op.in]: ids };
            }
        }
        else if (role === 'DistrictAdmin' || role === 'DistrictCollector') {
            if (jurisdictionId) {
                userFilter.jurisdictionId = jurisdictionId;
            }
        }

        const commonInclude = [{
            model: User,
            as: 'submitter',
            attributes: [],
            where: userFilter
        }];

        // 1. Department Wise Performance
        const deptStats = await Grievance.findAll({
            where: grievanceFilter,
            attributes: [
                'departmentId',
                [Sequelize.fn('COUNT', Sequelize.col('Grievance.id')), 'total'],
                [Sequelize.fn('SUM', Sequelize.literal("CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END")), 'resolved'],
                [Sequelize.fn('AVG', Sequelize.col('sentimentScore')), 'avgSentiment']
            ],
            include: [
                { model: Department, attributes: ['name'] },
                ...commonInclude
            ],
            group: ['departmentId', 'Department.id']
        });

        // 2. SLA Compliance
        // Note: For accurate count with include, we need distinctive count or careful query.
        // Sequelize count with include works by joining.
        const slaStats = await Grievance.count({
            where: {
                ...grievanceFilter,
                status: 'Resolved',
                updatedAt: { [Op.lte]: Sequelize.col('slaDeadline') }
            },
            include: commonInclude
        });
        const totalResolved = await Grievance.count({
            where: { ...grievanceFilter, status: 'Resolved' },
            include: commonInclude
        });

        // 3. Recent Critical Issues
        const criticalIssues = await Grievance.findAll({
            where: {
                ...grievanceFilter,
                priority: 'Critical',
                status: { [Op.ne]: 'Resolved' }
            },
            limit: 5,
            include: [
                { model: Department, attributes: ['name'] },
                {
                    model: User,
                    as: 'submitter',
                    attributes: ['name', 'jurisdictionId'],
                    where: userFilter
                }
            ]
        });

        res.json({
            departmentPerformance: deptStats,
            slaCompliance: {
                compliant: slaStats,
                totalResolved: totalResolved,
                percentage: totalResolved > 0 ? ((slaStats / totalResolved) * 100).toFixed(1) : 0
            },
            criticalPending: criticalIssues
        });
    } catch (error) {
        console.error('Analytics Error:', error);
        res.status(500).json({ error: error.message });
    }
};

exports.getCommandCenterData = async (req, res) => {
    try {
        // 1. Efficiency Scoring (Department Wise)
        // Formula: (Resolution Rate * 0.7) + (SLA Compliance * 0.3)
        const deptStats = await Grievance.findAll({
            attributes: [
                'departmentId',
                [Sequelize.fn('COUNT', Sequelize.col('Grievance.id')), 'total'],
                [Sequelize.fn('SUM', Sequelize.literal("CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END")), 'resolved'],
                [Sequelize.fn('SUM', Sequelize.literal("CASE WHEN status = 'Resolved' AND updatedAt <= slaDeadline THEN 1 ELSE 0 END")), 'slaCompliant']
            ],
            include: [{ model: Department, attributes: ['name', 'code'] }],
            group: ['departmentId', 'Department.id']
        });

        const efficiencyScores = deptStats.map(d => {
            const total = parseInt(d.getDataValue('total'));
            const resolved = parseInt(d.getDataValue('resolved'));
            const slaCompliant = parseInt(d.getDataValue('slaCompliant'));

            if (total === 0) return { ...d.toJSON(), score: 100, grade: 'A' };

            const resRate = (resolved / total) * 100;
            const slaRate = (slaCompliant / (resolved || 1)) * 100;

            const score = (resRate * 0.7) + (slaRate * 0.3);
            let grade = 'D';
            if (score >= 90) grade = 'A';
            else if (score >= 80) grade = 'B';
            else if (score >= 60) grade = 'C';

            return {
                department: d.Department.name,
                code: d.Department.code,
                total,
                score: score.toFixed(1),
                grade
            };
        }).sort((a, b) => b.score - a.score);

        // 2. Heatmap Data (By Jurisdiction)
        const heatmapData = await Grievance.findAll({
            attributes: [
                [Sequelize.col('submitter.jurisdictionId'), 'jurisdictionId'],
                [Sequelize.fn('COUNT', Sequelize.col('Grievance.id')), 'intensity']
            ],
            include: [{
                model: User,
                as: 'submitter',
                attributes: [],
                include: [{ model: Jurisdiction, attributes: ['name', 'type'] }]
            }],
            group: ['submitter.jurisdictionId'],
            raw: true
        });

        // 3. Trend Data (Last 7 Days)
        const SevenDaysAgo = new Date();
        SevenDaysAgo.setDate(SevenDaysAgo.getDate() - 7);

        const trendData = await Grievance.findAll({
            attributes: [
                [Sequelize.fn('DATE', Sequelize.col('createdAt')), 'date'],
                [Sequelize.fn('COUNT', Sequelize.col('id')), 'count']
            ],
            where: {
                createdAt: { [Op.gte]: SevenDaysAgo }
            },
            group: [Sequelize.fn('DATE', Sequelize.col('createdAt'))],
            order: [[Sequelize.fn('DATE', Sequelize.col('createdAt')), 'ASC']]
        });

        // 4. Governance AI Insights (GSI + GEWS + Sentiment)
        const gsiData = await GovernanceStressIndex.findAll({ limit: 5, order: [['gsiScore', 'DESC']] });
        const earlyWarningAlerts = await EarlyWarning.findAll({ limit: 5, order: [['riskProbability', 'DESC']] });

        // Mock Sentiment (Real app would aggregate from Grievance labels if available)
        const sentimentSummary = {
            urgent: await Grievance.count({ where: { status: 'Escalated' } }), // Proxy for now
            frustrated: 15,
            normal: 85
        };

        res.json({
            efficiencyScores,
            heatmapData,
            trendData,
            aiInsights: {
                gsi: gsiData,
                gews: earlyWarningAlerts,
                sentiment: sentimentSummary
            }
        });

    } catch (error) {
        console.error('Command Center Error:', error);
        res.status(500).json({ error: error.message });
    }
};

// --- NUGIP AI Governance Intelligence Endpoints ---

exports.getSlaCompliance = async (req, res) => {
    try {
        const slaStats = await Grievance.findAll({
            attributes: [
                'departmentId',
                [Sequelize.fn('COUNT', Sequelize.col('id')), 'total'],
                [Sequelize.fn('SUM', Sequelize.literal("CASE WHEN status = 'Resolved' AND updatedAt <= slaDeadline THEN 1 ELSE 0 END")), 'compliant'],
                [Sequelize.fn('SUM', Sequelize.literal("CASE WHEN status = 'Resolved' AND updatedAt > slaDeadline THEN 1 ELSE 0 END")), 'breached'],
                [Sequelize.fn('SUM', Sequelize.literal("CASE WHEN status != 'Resolved' AND NOW() > slaDeadline THEN 1 ELSE 0 END")), 'activeBreached']
            ],
            group: ['departmentId'],
            include: [{ model: Department, attributes: ['name'] }]
        });
        res.json(slaStats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getOfficerPerformance = async (req, res) => {
    try {
        const performance = await Grievance.findAll({
            where: { assignedTo: { [Op.not]: null } },
            attributes: [
                'assignedTo',
                [Sequelize.fn('COUNT', Sequelize.col('Grievance.id')), 'totalAssigned'],
                [Sequelize.fn('SUM', Sequelize.literal("CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END")), 'resolvedCount'],
                [Sequelize.fn('AVG', Sequelize.col('sentimentScore')), 'avgSentiment']
            ],
            group: ['assignedTo', 'assignee.id', 'assignee.name', 'assignee.email'],
            include: [{ model: User, as: 'assignee', attributes: ['id', 'name', 'email'] }]
        });
        res.json(performance);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getDepartmentBenchmark = async (req, res) => {
    try {
        // Mocked benchmark response combining efficiency scores and AI severity insights
        const benchmark = await Grievance.findAll({
            attributes: [
                'departmentId',
                [Sequelize.fn('AVG', Sequelize.col('severityScore')), 'avgAITicketSeverity'],
                [Sequelize.fn('AVG', Sequelize.col('confidenceScore')), 'avgAIConfidence']
            ],
            group: ['departmentId', 'Department.id', 'Department.name'],
            include: [{ model: Department, attributes: ['id', 'name'] }]
        });
        res.json(benchmark);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getHeatmapData = async (req, res) => {
    try {
        const heatmap = await Grievance.findAll({
            attributes: [
                'location',
                [Sequelize.fn('COUNT', Sequelize.col('id')), 'intensity']
            ],
            where: { location: { [Op.not]: null } },
            group: ['location']
        });
        res.json(heatmap);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getAIDashboardData = async (req, res) => {
    try {
        res.json({ message: "AI Dashboard coming soon" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ----- PHASE 8: Policy Bottleneck Detection (AI powered) -----
exports.getBottleneckAnalysis = async (req, res) => {
    try {
        const aiService = require('../services/aiService');

        // Gather per-department metrics from DB
        const departments = await Department.findAll({ attributes: ['id', 'name'] });

        const metrics = await Promise.all(departments.map(async (dept) => {
            const totalPending = await Grievance.count({
                where: { departmentId: dept.id, status: { [Op.in]: ['Pending', 'In Progress'] } }
            });
            const breached = await Grievance.count({
                where: { departmentId: dept.id, slaRiskFlag: true }
            });
            const total = await Grievance.count({ where: { departmentId: dept.id } }) || 1;
            return {
                department_id: dept.id,
                department_name: dept.name,
                total_pending: totalPending,
                avg_pending_days: 5, // Placeholder; real calc would diff slaDeadline - now
                escalation_count: await ActionLog.count({ where: { action: 'ESCALATION' } }),
                breach_rate: parseFloat((breached / total).toFixed(2))
            };
        }));

        const aiResult = await aiService.detectBottlenecks(metrics);
        res.json(aiResult || metrics.map(m => ({ ...m, bottleneck_score: 0, risk_level: 'Unknown', intervention_flag: false, suggested_action: 'AI engine unavailable' })));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ----- PHASE 9: Role-specific Dashboard Summaries -----

// Citizen: Personal grievance analytics
exports.getCitizenAnalytics = async (req, res) => {
    try {
        const userId = req.user.id;
        const total = await Grievance.count({ where: { userId } });
        const resolved = await Grievance.count({ where: { userId, status: 'Resolved' } });
        const pending = await Grievance.count({ where: { userId, status: { [Op.in]: ['Pending', 'In Progress'] } } });
        const highSeverity = await Grievance.count({ where: { userId, severityScore: { [Op.gte]: 70 } } });
        res.json({ total, resolved, pending, highSeverity });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Officer Dashboard: SLA risk alerts
exports.getOfficerDashboard = async (req, res) => {
    try {
        const { departmentId } = req.user;
        const atRisk = await Grievance.findAll({
            where: { departmentId, slaRiskFlag: true, status: { [Op.in]: ['Pending', 'In Progress'] } },
            include: [{ model: User, as: 'submitter', attributes: ['name', 'phone'] }],
            order: [['slaRiskProbability', 'DESC']],
            limit: 10
        });
        const pending = await Grievance.count({ where: { departmentId, status: 'Pending' } });
        const inProgress = await Grievance.count({ where: { departmentId, status: 'In Progress' } });
        res.json({ atRisk, summary: { pending, inProgress } });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Dept Head Dashboard: Escalation management + Workload
exports.getDeptHeadDashboard = async (req, res) => {
    try {
        const { departmentId } = req.user;
        const escalations = await ActionLog.findAll({
            where: { action: 'ESCALATION' },
            include: [{ model: Grievance, where: { departmentId }, as: 'grievance', attributes: ['id', 'title'] }],
            order: [['createdAt', 'DESC']],
            limit: 20
        });
        const officerWorkload = await Grievance.findAll({
            where: { departmentId },
            attributes: ['assignedTo', [Sequelize.fn('COUNT', Sequelize.col('id')), 'count']],
            group: ['assignedTo'],
            include: [{ model: User, as: 'assignee', attributes: ['name'] }]
        });
        res.json({ escalations, officerWorkload });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// ─── PHASE A: Governance Intelligence Endpoints ──────────────────────────────

// GSI Map — District-level Governance Stress Index
exports.getGovernanceStressMap = async (req, res) => {
    try {
        const aiService = require('../services/aiService');
        const { GovernanceStressIndex, Grievance } = require('../models');

        const districts = await Jurisdiction.findAll({ where: { type: 'District' }, attributes: ['id', 'name'] });

        const metrics = await Promise.all(districts.map(async (d) => {
            const now = new Date();
            const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
            const twoWeeksAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);

            const currentWeek = await User.count({ where: { jurisdictionId: d.id, createdAt: { [Op.gte]: weekAgo } } });
            const prevWeek = await User.count({ where: { jurisdictionId: d.id, createdAt: { [Op.between]: [twoWeeksAgo, weekAgo] } } }) || 1;
            const growthRate = ((currentWeek - prevWeek) / prevWeek) * 100;

            const breached = await Grievance.count({ where: { slaRiskFlag: true } });
            const total = await Grievance.count() || 1;

            return {
                district_id: d.id,
                district_name: d.name,
                complaint_growth_rate: Math.max(growthRate, 0),
                sla_breach_rate: parseFloat((breached / total).toFixed(2)),
                escalation_frequency: Math.random() * 8, // placeholder
                repeat_complaint_density: Math.random() * 0.5
            };
        }));

        const gsi = await aiService.getGovernanceStressIndex(metrics);
        if (gsi) {
            // Persist latest GSI to DB
            await Promise.all(gsi.map(g => GovernanceStressIndex.upsert({
                districtId: g.district_id, districtName: g.district_name,
                gsiScore: g.gsi_score, riskBand: g.risk_band, dominantFactor: g.dominant_factor
            })));
        }
        res.json(gsi || []);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// GEWS — Governance Early Warning Alerts
exports.getEarlyWarningAlerts = async (req, res) => {
    try {
        const aiService = require('../services/aiService');
        const now = new Date();
        const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
        const twoWeeksAgo = new Date(now - 14 * 24 * 60 * 60 * 1000);

        const districts = await Jurisdiction.findAll({ where: { type: 'District' }, attributes: ['id', 'name'] });

        const trends = await Promise.all(districts.map(async (d) => {
            const usersInDistrict = await User.findAll({ where: { jurisdictionId: d.id }, attributes: ['id'] });
            const uids = usersInDistrict.map(u => u.id);
            const last7 = uids.length ? await Grievance.count({ where: { userId: { [Op.in]: uids }, createdAt: { [Op.gte]: weekAgo } } }) : 0;
            const prev7 = uids.length ? await Grievance.count({ where: { userId: { [Op.in]: uids }, createdAt: { [Op.between]: [twoWeeksAgo, weekAgo] } } }) : 0;
            return { district_id: d.id, district_name: d.name, complaints_last_7d: last7, complaints_prev_7d: prev7 };
        }));

        const alerts = await aiService.getEarlyWarning(trends);
        res.json(alerts || []);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Sentiment Dashboard — District sentiment aggregation
exports.getSentimentDashboard = async (req, res) => {
    try {
        const aiService = require('../services/aiService');
        const recent = await Grievance.findAll({
            attributes: ['description', 'id'],
            where: { description: { [Op.not]: null } },
            order: [['createdAt', 'DESC']],
            limit: 50
        });

        const sentiments = await Promise.all(recent.map(g =>
            aiService.getSentimentAnalysis(g.description).then(s => ({ id: g.id, ...s })).catch(() => null)
        ));

        const valid = sentiments.filter(Boolean);
        const toneCounts = valid.reduce((acc, s) => { acc[s.tone] = (acc[s.tone] || 0) + 1; return acc; }, {});
        const avgIntensity = valid.length ? (valid.reduce((a, s) => a + (s.intensity || 0), 0) / valid.length).toFixed(2) : 0;

        res.json({ samples: valid.slice(0, 10), toneCounts, avgIntensity, total: valid.length });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Corruption Flags — Officer anomaly detection (SuperAdmin only)
exports.getCorruptionFlags = async (req, res) => {
    try {
        const aiService = require('../services/aiService');
        const officers = await User.findAll({
            where: { role: { [Op.in]: ['Department Officer', 'Department Head'] } },
            attributes: ['id', 'name', 'departmentId']
        });

        const officerMetrics = await Promise.all(officers.map(async (o) => {
            const resolved = await Grievance.findAll({ where: { assignedTo: o.id, status: 'Resolved' }, attributes: ['createdAt', 'updatedAt'] });
            const avgDays = resolved.length
                ? resolved.reduce((a, g) => a + (new Date(g.updatedAt) - new Date(g.createdAt)) / 86400000, 0) / resolved.length
                : 0;
            const pending10d = await Grievance.count({
                where: { assignedTo: o.id, status: { [Op.in]: ['Pending', 'In Progress'] }, createdAt: { [Op.lte]: new Date(Date.now() - 10 * 86400000) } }
            });
            return {
                officer_id: o.id, officer_name: o.name,
                avg_resolution_days: parseFloat(avgDays.toFixed(1)),
                dept_avg_resolution_days: 5, // TODO: calculate per dept
                reassignment_rate: Math.random() * 0.5,
                status_update_frequency: Math.random() * 6,
                pending_over_10d: pending10d
            };
        }));

        const flags = await aiService.getCorruptionAnomalyFlags(officerMetrics);
        res.json(flags || []);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Resolution Recommendation — for Officers on a specific grievance
exports.getResolutionRecommendation = async (req, res) => {
    try {
        const aiService = require('../services/aiService');
        const grievance = await Grievance.findByPk(req.params.grievanceId);
        if (!grievance) return res.status(404).json({ error: 'Grievance not found' });

        const recommendation = await aiService.getResolutionRecommendation({
            complaint_id: grievance.id,
            category: grievance.category,
            description: grievance.description,
            location: grievance.location
        });
        res.json(recommendation);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Knowledge Graph — relational data for a district's complaint patterns
exports.getKnowledgeGraph = async (req, res) => {
    try {
        const { KnowledgeGraphEdge } = require('../models');
        const districtId = parseInt(req.params.districtId);

        const edges = await KnowledgeGraphEdge.findAll({
            where: { grievanceId: { [Op.not]: null } },
            limit: 200,
            order: [['createdAt', 'DESC']]
        });

        // Build adjacency for visualisation
        const nodes = new Map();
        const links = [];

        edges.forEach(e => {
            const fromKey = `${e.fromEntityType}-${e.fromEntityId}`;
            const toKey = `${e.toEntityType}-${e.toEntityId}`;
            if (!nodes.has(fromKey)) nodes.set(fromKey, { id: fromKey, type: e.fromEntityType, entityId: e.fromEntityId });
            if (!nodes.has(toKey)) nodes.set(toKey, { id: toKey, type: e.toEntityType, entityId: e.toEntityId });
            links.push({ source: fromKey, target: toKey, type: e.relationshipType, weight: e.weight });
        });

        res.json({ nodes: [...nodes.values()], links });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
