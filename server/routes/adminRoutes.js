const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyToken, checkRole } = require('../middlewares/authMiddleware');

router.get('/anomalies', verifyToken, checkRole(['SuperAdmin']), adminController.getAnomalies);

module.exports = router;
