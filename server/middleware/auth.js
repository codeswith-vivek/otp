// ============================================
// Authentication Middleware
// ============================================
// JWT token verification and session validation
// Updated for MongoDB using Mongoose

const jwt = require('jsonwebtoken');
const Session = require('../models/Session');

/**
 * Middleware to verify JWT token from cookies or Authorization header
 * Attaches decoded user data to req.user if valid
 * Also validates the session exists in the database
 */
async function authenticateToken(req, res, next) {
  // Try to get token from cookie first, then Authorization header
  const token =
    req.cookies?.auth_token ||
    req.headers.authorization?.replace('Bearer ', '');

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in.',
    });
  }

  try {
    // Verify the JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if the session still exists in the database
    const session = await Session.findOne({
      tokenId: decoded.tokenId,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      // Clear the invalid cookie
      res.clearCookie('auth_token');
      return res.status(401).json({
        success: false,
        message: 'Session expired or invalidated. Please log in again.',
      });
    }

    // Update last active timestamp for the session
    await Session.updateOne(
      { tokenId: decoded.tokenId },
      { lastActive: new Date() }
    );

    // Attach user info to the request object
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      tokenId: decoded.tokenId,
    };

    next();
  } catch (error) {
    // Handle specific JWT errors with helpful messages
    if (error.name === 'TokenExpiredError') {
      res.clearCookie('auth_token');
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      res.clearCookie('auth_token');
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Authentication error.',
    });
  }
}

module.exports = { authenticateToken };
