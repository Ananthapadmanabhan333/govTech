const cron = require('node-cron');
const { AnomalyEvent } = require('../models');

function startAnomalyDetection() {
    // Run daily at midnight '0 0 * * *'
    cron.schedule('0 0 * * *', async () => {
        try {
            console.log('Running daily anomaly detection...');

            // Note: In production, this would request the Python AI engine for deep analysis
            // e.g., const results = await axios.get('http://ai-engine:8000/api/ai/anomalies/run-detection');

            // Simulating an anomaly finding
            const newSpike = await AnomalyEvent.create({
                anomalyType: 'CATEGORY_SPIKE',
                anomalyFlag: true,
                description: 'Detected an unusual 45% spike in Infrastructure/Roads complaints over the last 24 hours.',
                severity: 'HIGH'
            });

            console.log('Anomaly detected and logged:', newSpike.id);
        } catch (error) {
            console.error('Anomaly Detection Cron Job Error:', error);
        }
    });
}

module.exports = { startAnomalyDetection };
