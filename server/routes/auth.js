const express = require('express');
const { register, login, sendOtp, verifyOtp, verifyIdentity } = require('../controllers/authController');
const { verifyToken } = require('../middlewares/authMiddleware');
const { authLimiter, otpLimiter } = require('../middlewares/rateLimiter');
const router = express.Router();

// OTP Auth
router.post('/send-otp', otpLimiter, sendOtp);
router.post('/verify-otp', authLimiter, verifyOtp);

// Identity
router.post('/verify-identity', authLimiter, verifyToken, verifyIdentity);

// Legacy (Admin)
router.post('/login', authLimiter, login);
router.post('/mfa-verify', verifyToken, require('../controllers/authController').mfaVerify);
router.post('/register', register);

module.exports = router;
