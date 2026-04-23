// ============================================
// Login History Model - MongoDB Schema
// ============================================
// Audit log of all login attempts (successful and failed)

const mongoose = require('mongoose');

const loginHistorySchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    action: {
      type: String,
      required: true,
      enum: ['SEND_OTP', 'VERIFY_OTP', 'LOGOUT'],
    },
    status: {
      type: String,
      required: true,
      enum: ['SUCCESS', 'FAILED', 'RATE_LIMITED', 'EXPIRED', 'MAX_ATTEMPTS', 'INVALID_OTP', 'NO_OTP_FOUND'],
    },
    ipAddress: {
      type: String,
      default: null,
    },
    deviceInfo: {
      type: String,
      default: null,
    },
    details: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'login_history',
  }
);

// Index for efficient audit log queries
loginHistorySchema.index({ email: 1, createdAt: -1 });
loginHistorySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('LoginHistory', loginHistorySchema);
