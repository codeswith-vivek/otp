// ============================================
// User Routes - Dashboard & Profile APIs
// ============================================
// Protected routes that require authentication
// Updated for MongoDB using Mongoose

const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const User = require('../models/User');
const Session = require('../models/Session');
const LoginHistory = require('../models/LoginHistory');

const router = express.Router();

// ============================================
// GET /api/user/profile
// ============================================
// Returns the authenticated user's profile data
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        email: user.email,
        displayName: user.displayName || user.email.split('@')[0],
        isVerified: user.isVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        lastLogin: user.lastLogin,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching profile.' });
  }
});

// ============================================
// PUT /api/user/profile
// ============================================
// Update the user's display name
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { displayName } = req.body;

    if (!displayName || displayName.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Display name must be at least 2 characters.',
      });
    }

    await User.findByIdAndUpdate(req.user.id, {
      displayName: displayName.trim(),
    });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      displayName: displayName.trim(),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error updating profile.' });
  }
});

// ============================================
// GET /api/user/sessions
// ============================================
// Returns all active sessions for the current user
router.get('/sessions', authenticateToken, async (req, res) => {
  try {
    const sessions = await Session.find({
      userId: req.user.id,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActive: -1 })
      .lean();

    // Mark the current session
    const formattedSessions = sessions.map((s) => ({
      id: s._id,
      deviceInfo: parseUserAgent(s.deviceInfo),
      ipAddress: s.ipAddress,
      isRemembered: s.isRemembered,
      isCurrent: s.tokenId === req.user.tokenId,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      lastActive: s.lastActive,
    }));

    res.json({
      success: true,
      sessions: formattedSessions,
      totalActive: formattedSessions.length,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching sessions.' });
  }
});

// ============================================
// DELETE /api/user/sessions/:id
// ============================================
// Revoke a specific session (not the current one)
router.delete('/sessions/:id', authenticateToken, async (req, res) => {
  try {
    const sessionId = req.params.id;

    // Make sure users can only delete their own sessions
    const session = await Session.findOne({
      _id: sessionId,
      userId: req.user.id,
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found.',
      });
    }

    // Don't allow revoking the current session via this endpoint
    if (session.tokenId === req.user.tokenId) {
      return res.status(400).json({
        success: false,
        message: 'Cannot revoke current session. Use logout instead.',
      });
    }

    await Session.deleteOne({ _id: sessionId, userId: req.user.id });

    res.json({
      success: true,
      message: 'Session revoked successfully.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error revoking session.' });
  }
});

// ============================================
// GET /api/user/login-history
// ============================================
// Returns recent login history for the user
router.get('/login-history', authenticateToken, async (req, res) => {
  try {
    const history = await LoginHistory.find({ email: req.user.email })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const formattedHistory = history.map((h) => ({
      action: h.action,
      status: h.status,
      ipAddress: h.ipAddress,
      device: parseUserAgent(h.deviceInfo),
      timestamp: h.createdAt,
    }));

    res.json({
      success: true,
      history: formattedHistory,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching login history.' });
  }
});

// ============================================
// GET /api/user/stats
// ============================================
// Returns dashboard statistics for the user
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    // Total login count
    const loginCount = await LoginHistory.countDocuments({
      email: req.user.email,
      action: 'VERIFY_OTP',
      status: 'SUCCESS',
    });

    // Active sessions count
    const sessionCount = await Session.countDocuments({
      userId: req.user.id,
      expiresAt: { $gt: new Date() },
    });

    // Account creation date
    const user = await User.findById(req.user.id).lean();

    // Failed attempts in last 24h
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const failedAttempts = await LoginHistory.countDocuments({
      email: req.user.email,
      status: { $in: ['INVALID_OTP', 'EXPIRED', 'MAX_ATTEMPTS'] },
      createdAt: { $gt: oneDayAgo },
    });

    res.json({
      success: true,
      stats: {
        totalLogins: loginCount,
        activeSessions: sessionCount,
        accountCreated: user.createdAt,
        failedAttemptsLast24h: failedAttempts,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Error fetching stats.' });
  }
});

// ============================================
// Helper: Parse User Agent string
// ============================================
function parseUserAgent(ua) {
  if (!ua || ua === 'Unknown') return { browser: 'Unknown', os: 'Unknown', summary: 'Unknown Device' };

  let browser = 'Unknown Browser';
  let os = 'Unknown OS';

  // Detect browser
  if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/')) browser = 'Chrome';
  else if (ua.includes('Safari/') && !ua.includes('Chrome')) browser = 'Safari';
  else if (ua.includes('Opera') || ua.includes('OPR/')) browser = 'Opera';

  // Detect OS
  if (ua.includes('Windows NT 10')) os = 'Windows 10/11';
  else if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';

  return { browser, os, summary: `${browser} on ${os}` };
}

module.exports = router;
