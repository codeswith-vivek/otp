// ============================================
// Database Configuration - MongoDB Setup
// ============================================
// Connect to MongoDB Atlas for production deployment
// Models are defined separately in /models directory

const mongoose = require('mongoose');

mongoose.set('bufferCommands', false);
mongoose.set('bufferTimeoutMS', 0);

/**
 * Initialize MongoDB connection
 * Connects to MongoDB Atlas using the MONGODB_URI from .env
 * Ensures proper connection configuration for production
 */
async function initDatabase() {
  try {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      throw new Error(
        'MONGODB_URI environment variable is not set. Please configure it in your .env file.'
      );
    }

    // Fail fast in development so the app can still boot with a clear warning.
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    console.log('✅ MongoDB connected successfully');

    // Enable connection event handling for better observability
    mongoose.connection.on('disconnected', () => {
      console.log('⚠️  MongoDB disconnected');
    });

    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

    return mongoose.connection;
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error.message);
    // In production we should exit to avoid running without DB
    if (process.env.NODE_ENV === 'production') {
      process.exit(1);
    }
    // In development, don't exit—allow server to start for local testing
    return null;
  }
}

/**
 * Gracefully close MongoDB connection
 */
async function closeDatabase() {
  try {
    await mongoose.disconnect();
    console.log('✅ MongoDB connection closed');
  } catch (error) {
    console.error('❌ Error closing MongoDB connection:', error);
  }
}

function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

module.exports = { initDatabase, closeDatabase, isDatabaseConnected };
