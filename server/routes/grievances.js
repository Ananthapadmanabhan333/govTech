const express = require('express');
const { createGrievance, getAllGrievances, updateStatus, predictCategory } = require('../controllers/grievanceController');
const { verifyToken, checkRole } = require('../middlewares/authMiddleware');
const { grievanceLimiter } = require('../middlewares/rateLimiter');
const upload = require('../middlewares/uploadMiddleware');
const router = express.Router();

router.post('/predict', verifyToken, predictCategory); // New AI prediction route
router.post('/', verifyToken, grievanceLimiter, upload.array('attachments', 5), createGrievance);
router.get('/', verifyToken, getAllGrievances);
router.patch('/:id/status', verifyToken, checkRole(['Department Officer', 'Department Head', 'Admin']), updateStatus);

module.exports = router;
