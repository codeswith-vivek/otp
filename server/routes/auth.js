// ============================================
// Authentication Routes
// ============================================
// Handles: Send OTP, Verify OTP, Resend OTP, Check Auth, Logout
// Updated for MongoDB using Mongoose

const express = require('express');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { generateOTP, hashOTP, verifyOTP, getExpiryTime } = require('../utils/otp');
const { sendOTPEmail } = require('../utils/mailer');
const { otpSendLimiter, otpVerifyLimiter, checkEmailRateLimit } = require('../middleware/rateLimiter');
const { authenticateToken } = require('../middleware/auth');
const User = require('../models/User');
const OTP = require('../models/OTP');
const Session = require('../models/Session');
const LoginHistory = require('../models/LoginHistory');

const router = express.Router();

// ============================================
// POST /api/auth/send-otp
// ============================================
// Sends a new OTP to the specified email address
router.post('/send-otp', otpSendLimiter, async (req, res) => {
  try {
    const { email } = req.body;

    // Validate email format
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check per-email rate limit (max 5 OTPs per hour)
    const rateCheck = await checkEmailRateLimit(normalizedEmail);
    if (!rateCheck.allowed) {
      await logAction(normalizedEmail, null, 'SEND_OTP', 'RATE_LIMITED', req);
      return res.status(429).json({
        success: false,
        message: `Too many OTP requests for this email. ${rateCheck.remaining} remaining. Please wait.`,
      });
    }

    // Check cooldown - prevent resending within 60 seconds
    const cooldownSeconds = parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS) || 60;
    const recentOTP = await OTP.findOne({ email: normalizedEmail, isUsed: false })
      .sort({ createdAt: -1 })
      .lean();

    if (recentOTP) {
      const timeSince = Date.now() - new Date(recentOTP.createdAt).getTime();
      const remainingCooldown = Math.ceil((cooldownSeconds * 1000 - timeSince) / 1000);

      if (remainingCooldown > 0) {
        return res.status(429).json({
          success: false,
          message: `Please wait ${remainingCooldown} seconds before requesting a new code.`,
          cooldownRemaining: remainingCooldown,
        });
      }
    }

    // Invalidate any existing unused OTPs for this email
    await OTP.updateMany(
      { email: normalizedEmail, isUsed: false },
      { isUsed: true }
    );

    // Generate new OTP and hash it for secure storage
    const otp = generateOTP();
    const otpHash = await hashOTP(otp);
    const expiresAt = getExpiryTime();

    // Store hashed OTP in database
    await OTP.create({
      email: normalizedEmail,
      otpHash,
      maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS) || 3,
      expiresAt,
    });

    // Send OTP via email
    await sendOTPEmail(normalizedEmail, otp);

    // Log the action
    await logAction(normalizedEmail, null, 'SEND_OTP', 'SUCCESS', req);

    res.json({
      success: true,
      message: 'Verification code sent to your email.',
      expiresIn: parseInt(process.env.OTP_EXPIRY_MINUTES) || 5,
      cooldown: cooldownSeconds,
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again.',
    });
  }
});

// ============================================
// POST /api/auth/verify-otp
// ============================================
// Verifies the OTP and creates a user session
router.post('/verify-otp', otpVerifyLimiter, async (req, res) => {
  try {
    const { email, otp, rememberDevice } = req.body;

    // Validate inputs
    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and OTP are required.',
      });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        message: 'OTP must be a 6-digit number.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Find the latest unused OTP for this email
    const otpRecord = await OTP.findOne({ email: normalizedEmail, isUsed: false })
      .sort({ createdAt: -1 });

    // No OTP found
    if (!otpRecord) {
      await logAction(normalizedEmail, null, 'VERIFY_OTP', 'NO_OTP_FOUND', req);
      return res.status(400).json({
        success: false,
        message: 'No verification code found. Please request a new one.',
      });
    }

    // Check if OTP has expired
    if (new Date(otpRecord.expiresAt) < new Date()) {
      await OTP.updateOne({ _id: otpRecord._id }, { isUsed: true });
      await logAction(normalizedEmail, null, 'VERIFY_OTP', 'EXPIRED', req);
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please request a new one.',
        expired: true,
      });
    }

    // Check max attempts
    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      await OTP.updateOne({ _id: otpRecord._id }, { isUsed: true });
      await logAction(normalizedEmail, null, 'VERIFY_OTP', 'MAX_ATTEMPTS', req);
      return res.status(400).json({
        success: false,
        message: 'Too many incorrect attempts. Please request a new code.',
        maxAttempts: true,
      });
    }

    // Increment attempt counter
    await OTP.updateOne({ _id: otpRecord._id }, { $inc: { attempts: 1 } });

    // Verify OTP against hash
    const isValid = await verifyOTP(otp, otpRecord.otpHash);

    if (!isValid) {
      const remainingAttempts = otpRecord.maxAttempts - otpRecord.attempts - 1;
      await logAction(normalizedEmail, null, 'VERIFY_OTP', 'INVALID_OTP', req);
      return res.status(400).json({
        success: false,
        message: `Incorrect verification code. ${remainingAttempts} attempt(s) remaining.`,
        remainingAttempts,
      });
    }

    // ✅ OTP is valid! Mark as used
    await OTP.updateOne({ _id: otpRecord._id }, { isUsed: true });

    // Create or get user account
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      // New user - create account
      user = await User.create({
        email: normalizedEmail,
        isVerified: true,
        lastLogin: new Date(),
      });
    } else {
      // Existing user - update last login & verification status
      user.isVerified = true;
      user.lastLogin = new Date();
      await user.save();
    }

    // Create JWT token with a unique token ID for session tracking
    const tokenId = uuidv4();
    const expiresIn = rememberDevice ? '30d' : (process.env.JWT_EXPIRES_IN || '7d');

    const token = jwt.sign(
      {
        userId: user._id,
        email: normalizedEmail,
        tokenId,
      },
      process.env.JWT_SECRET,
      { expiresIn }
    );

    // Parse the token to get actual expiry date
    const decoded = jwt.decode(token);
    const sessionExpiry = new Date(decoded.exp * 1000);

    // Store session in database
    const deviceInfo = req.headers['user-agent'] || 'Unknown Device';
    await Session.create({
      userId: user._id,
      tokenId,
      deviceInfo,
      ipAddress: req.ip,
      isRemembered: rememberDevice || false,
      expiresAt: sessionExpiry,
    });

    // Log successful login
    await logAction(normalizedEmail, user._id, 'VERIFY_OTP', 'SUCCESS', req);

    // Set httpOnly cookie for security
    const cookieMaxAge = rememberDevice ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    res.cookie('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: cookieMaxAge,
    });

    res.json({
      success: true,
      message: 'Login successful!',
      user: {
        id: user._id,
        email: normalizedEmail,
        displayName: user.displayName || normalizedEmail.split('@')[0],
      },
      token, // Also send in response body for API usage
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Verification failed. Please try again.',
    });
  }
});

// ============================================
// GET /api/auth/check
// ============================================
// Checks if the current user is authenticated
router.get('/check', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).lean();

    if (!user) {
      return res.status(401).json({ success: false, message: 'User not found.' });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
        createdAt: user.createdAt,
        lastLogin: user.lastLogin,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error checking authentication.' });
  }
});

// ============================================
// POST /api/auth/logout
// ============================================
// Invalidates the current session and clears cookies
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // Delete the current session from database
    await Session.deleteOne({ tokenId: req.user.tokenId });

    // Log the logout
    await logAction(req.user.email, req.user.id, 'LOGOUT', 'SUCCESS', req);

    // Clear the auth cookie
    res.clearCookie('auth_token');

    res.json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error logging out.' });
  }
});

// ============================================
// POST /api/auth/logout-all
// ============================================
// Invalidates ALL sessions for the user (logout everywhere)
router.post('/logout-all', authenticateToken, async (req, res) => {
  try {
    // Delete all sessions for this user
    const result = await Session.deleteMany({ userId: req.user.id });

    await logAction(req.user.email, req.user.id, 'LOGOUT', 'SUCCESS', req);

    res.clearCookie('auth_token');

    res.json({
      success: true,
      message: `Logged out from all ${result.deletedCount} device(s).`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error logging out from all devices.' });
  }
});

// ============================================
// Helper Functions
// ============================================

/**
 * Validate email format using regex
 */
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Log authentication actions to the LoginHistory collection
 */
async function logAction(email, userId, action, status, req) {
  try {
    const deviceInfo = req.headers['user-agent'] || 'Unknown';
    const ipAddress = req.ip;

    await LoginHistory.create({
      email,
      userId,
      action,
      status,
      ipAddress,
      deviceInfo,
    });
  } catch (error) {
    console.error('Error logging action:', error);
  }
}

module.exports = router;
