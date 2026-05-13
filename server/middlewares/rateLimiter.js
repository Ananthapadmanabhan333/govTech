const rateLimit = require('express-rate-limit');

// General API rate limiter
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    message: 'Too many requests from this IP, please try again later.',
    standardHeaders: true,
    legacyHeaders: false
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many login attempts, please try again after 15 minutes.',
    skipSuccessfulRequests: true
});

const otpLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 10,
    message: 'Too many OTP requests, please wait before requesting again.'
});

const grievanceLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 50,
    message: 'Grievance submission limit reached. Please try again later.'
});

module.exports = {
    apiLimiter,
    authLimiter,
    otpLimiter,
    grievanceLimiter
};

