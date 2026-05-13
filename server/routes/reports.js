const express = require('express');
const router = express.Router();
const { verifyToken, checkRole } = require('../middlewares/authMiddleware');
const { generateMonthlyReport, generateMonthlyReportPDF } = require('../services/reportService');

/**
 * GET /api/reports/monthly-intelligence
 * Returns JSON report OR PDF stream if ?format=pdf
 * Restricted to: SuperAdmin, StateAdmin
 */
router.get('/monthly-intelligence', verifyToken, checkRole(['SuperAdmin', 'StateAdmin']), async (req, res) => {
    try {
        if (req.query.format === 'pdf') {
            const pdfDoc = await generateMonthlyReportPDF();
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', 'attachment; filename=NUGIP_Intelligence_Report.pdf');
            pdfDoc.pipe(res);
            pdfDoc.end();
        } else {
            const report = await generateMonthlyReport();
            res.json(report);
        }
    } catch (error) {
        console.error('Report Generation Error:', error);
        res.status(500).json({ error: 'Failed to generate intelligence report.' });
    }
});

module.exports = router;
