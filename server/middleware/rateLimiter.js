// ============================================
// Rate Limiting Middleware
// ============================================
// Dual-layer rate limiting: per-IP (global) and per-email (OTP specific)
// Prevents brute force attacks and OTP spam
// Updated for MongoDB using Mongoose

const rateLimit = require('express-rate-limit');
const OTP = require('../models/OTP');

/**
 * Global rate limiter - limits total requests per IP
 * Prevents general abuse of the API
 */
const globalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again later.',
  },
  standardHeaders: true, // Return rate limit info in headers
  legacyHeaders: false,
});

/**
 * Strict rate limiter for OTP send requests
 * Limits to 5 OTP requests per 15 minutes per IP
 */
const otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 OTP requests per window
  message: {
    success: false,
    message: 'Too many OTP requests. Please wait before requesting another code.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Combine IP + email for more granular limiting
    return `${req.ip}_${req.body?.email || 'unknown'}`;
  },
});

/**
 * Strict rate limiter for OTP verification attempts
 * Limits to 10 verify attempts per 15 minutes per IP
 */
const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: 'Too many verification attempts. Please wait before trying again.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Custom per-email rate limiter using MongoDB
 * Tracks OTP sends per email address with configurable limits
 * @param {string} email - Email to check
 * @param {number} maxPerHour - Maximum OTPs per hour (default: 5)
 * @returns {Promise<object>} { allowed: boolean, remaining: number, resetAt: Date }
 */
async function checkEmailRateLimit(email, maxPerHour = 5) {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  // Count OTPs sent to this email in the last hour
  const count = await OTP.countDocuments({
    email,
    createdAt: { $gt: oneHourAgo },
  });

  const allowed = count < maxPerHour;

  return {
    allowed,
    remaining: Math.max(0, maxPerHour - count),
    count,
    limit: maxPerHour,
  };
}

module.exports = {
  globalLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
  checkEmailRateLimit,
};
