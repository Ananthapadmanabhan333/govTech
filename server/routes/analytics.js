const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { verifyToken, checkRole } = require('../middlewares/authMiddleware');

// Core Governance Stats
router.get('/governance', verifyToken, analyticsController.getGovernanceStats);
router.get('/ai-dashboard', verifyToken, analyticsController.getAIDashboardData);
router.get('/command-center', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getCommandCenterData);

// Existing NUGIP AI Governance
router.get('/sla-compliance', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getSlaCompliance);
router.get('/officer-performance', verifyToken, checkRole(['SuperAdmin', 'StateAdmin', 'Department Head']), analyticsController.getOfficerPerformance);
router.get('/department-benchmark', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getDepartmentBenchmark);
router.get('/heatmap-data', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getHeatmapData);
router.get('/bottleneck-detect', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getBottleneckAnalysis);

// Phase 9: Role-specific Dashboards
router.get('/citizen-summary', verifyToken, checkRole(['Citizen']), analyticsController.getCitizenAnalytics);
router.get('/officer-dashboard', verifyToken, checkRole(['Department Officer', 'Department Head']), analyticsController.getOfficerDashboard);
router.get('/depthead-dashboard', verifyToken, checkRole(['Department Head', 'SuperAdmin', 'StateAdmin']), analyticsController.getDeptHeadDashboard);

// Phase A: Governance Intelligence OS
router.get('/gsi-map', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getGovernanceStressMap);
router.get('/early-warning', verifyToken, checkRole(['SuperAdmin']), analyticsController.getEarlyWarningAlerts);
router.get('/sentiment', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getSentimentDashboard);
router.get('/corruption-flags', verifyToken, checkRole(['SuperAdmin']), analyticsController.getCorruptionFlags);
router.get('/resolution-recommendation/:grievanceId', verifyToken, checkRole(['Department Officer', 'Department Head']), analyticsController.getResolutionRecommendation);
router.get('/knowledge-graph/:districtId', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), analyticsController.getKnowledgeGraph);

module.exports = router;

