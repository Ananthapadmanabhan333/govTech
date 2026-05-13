const { AnomalyEvent } = require('../models');

exports.getAnomalies = async (req, res) => {
    try {
        const anomalies = await AnomalyEvent.findAll({
            order: [['createdAt', 'DESC']],
            limit: 100
        });
        res.json(anomalies);
    } catch (error) {
        console.error('Fetch Anomalies Error:', error);
        res.status(500).json({ error: error.message });
    }
};
