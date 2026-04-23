// ============================================
// OTP Utility Functions
// ============================================
// Handles OTP generation, hashing, and verification

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * Generate a cryptographically secure 6-digit OTP
 * Uses crypto.randomInt for true randomness (not Math.random)
 * @returns {string} 6-digit OTP string (zero-padded)
 */
function generateOTP() {
  // Generate a random number between 100000 and 999999
  const otp = crypto.randomInt(100000, 999999);
  return otp.toString();
}

/**
 * Hash the OTP using bcrypt for secure storage
 * Even if database is compromised, OTPs cannot be reverse-engineered
 * @param {string} otp - Plain text OTP
 * @returns {Promise<string>} Hashed OTP
 */
async function hashOTP(otp) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(otp, salt);
}

/**
 * Verify a plain text OTP against a hashed value
 * @param {string} otp - Plain text OTP from user input
 * @param {string} hash - Stored hash from database
 * @returns {Promise<boolean>} True if OTP matches
 */
async function verifyOTP(otp, hash) {
  return bcrypt.compare(otp, hash);
}

/**
 * Calculate OTP expiry timestamp
 * @param {number} minutes - Minutes until expiry (default from env)
 * @returns {string} ISO timestamp string for expiry
 */
function getExpiryTime(minutes) {
  const expiryMinutes = minutes || parseInt(process.env.OTP_EXPIRY_MINUTES) || 5;
  const expiry = new Date(Date.now() + expiryMinutes * 60 * 1000);
  return expiry.toISOString();
}

module.exports = {
  generateOTP,
  hashOTP,
  verifyOTP,
  getExpiryTime,
};
