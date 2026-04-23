// ============================================
// Rate Limit Model - MongoDB Schema
// ============================================
// Tracks OTP send requests per email to prevent spam

const mongoose = require('mongoose');

const rateLimitSchema = new mongoose.Schema(
  {
    identifier: {
      type: String,
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      enum: ['SEND_OTP', 'VERIFY_OTP'],
    },
    count: {
      type: Number,
      default: 1,
    },
    windowStart: {
      type: Date,
      default: () => new Date(),
    },
  },
  {
    timestamps: true,
    collection: 'rate_limits',
  }
);

// Compound index for unique identifier + action combination
rateLimitSchema.index({ identifier: 1, action: 1 }, { unique: true });

// TTL Index: Remove rate limit entries after 1 hour (3600 seconds)
rateLimitSchema.index({ windowStart: 1 }, { expireAfterSeconds: 3600, background: true });

module.exports = mongoose.model('RateLimit', rateLimitSchema);
