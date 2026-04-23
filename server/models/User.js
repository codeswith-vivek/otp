// ============================================
// User Model - MongoDB Schema
// ============================================
// Stores verified user accounts (passwordless - OTP only)

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    displayName: {
      type: String,
      default: null,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true, // Automatically creates createdAt and updatedAt fields
    collection: 'users',
  }
);

module.exports = mongoose.model('User', userSchema);
