require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const path = require('path');

const { initDatabase, closeDatabase, isDatabaseConnected } = require('./config/database');
const { globalLimiter } = require('./middleware/rateLimiter');
const { verifyConnection } = require('./utils/mailer');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');

// Import MongoDB models
const User = require('./models/User');
const OTP = require('./models/OTP');
const Session = require('./models/Session');
const LoginHistory = require('./models/LoginHistory');
const RateLimit = require('./models/RateLimit');

// ---- Initialize Express App ----
const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// Middleware Stack
// ============================================

// Security headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
      },
    },
  })
);

// CORS - allow same origin for localhost development
app.use(
  cors({
    origin: `http://localhost:${PORT}`,
    credentials: true,
  })
);

// Parse JSON request bodies
app.use(express.json({ limit: '10kb' })); // Limit body size for security
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Parse cookies
app.use(cookieParser());

// Global rate limiter
app.use('/api/', globalLimiter);

app.get('/api/health', (req, res) => {
  const dbConnected = isDatabaseConnected();

  res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    status: dbConnected ? 'ok' : 'degraded',
    services: {
      database: dbConnected ? 'connected' : 'disconnected',
    },
    message: dbConnected
      ? 'API is ready.'
      : 'Database unavailable. Allow this machine in MongoDB Atlas Network Access and restart the server.',
  });
});

app.use('/api/', (req, res, next) => {
  if (isDatabaseConnected()) {
    return next();
  }

  return res.status(503).json({
    success: false,
    message:
      'Database unavailable. Add this machine to the MongoDB Atlas IP access list, then restart the server.',
  });
});

// Serve static frontend files from /public
app.use(express.static(path.join(__dirname, '..', 'public')));

// ============================================
// API Routes
// ============================================
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);

// ============================================
// Frontend Page Routes (SPA-style fallback)
// ============================================

// Serve dashboard page
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'dashboard.html'));
});

// Catch-all: serve index.html for any unmatched routes
app.get('*', (req, res) => {
  // Don't catch API routes
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint not found.' });
  }
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// ============================================
// Global Error Handler
// ============================================
app.use((err, req, res, next) => {
  console.error('💥 Unhandled Error:', err);
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error.',
  });
});

// ============================================
// Start Server
// ============================================
let dbConnection = null;

async function startServer() {
  try {
    // Initialize MongoDB connection
    dbConnection = await initDatabase();

    app.listen(PORT, async () => {
      console.log('');
      console.log('╔══════════════════════════════════════════════════╗');
      console.log('║       🔐 OTP Authentication System              ║');
      console.log('╠══════════════════════════════════════════════════╣');
      console.log(`║  🌐 Server:    http://localhost:${PORT}             ║`);
      console.log(`║  🗄️  Database:  MongoDB (Production Ready)       ║`);
      console.log(`║  🔒 Environment: ${process.env.NODE_ENV || 'development'}            ║`);
      console.log('╚══════════════════════════════════════════════════╝');
      console.log('');

      // Verify Gmail SMTP connection on startup
      const emailReady = await verifyConnection();
      if (!emailReady) {
        console.log('');
        console.log('⚠️  WARNING: Gmail SMTP is not configured properly.');
        console.log('   The server will start, but OTP emails will fail.');
        console.log('   Please check your .env file for GMAIL_USER and GMAIL_APP_PASSWORD.');
        console.log('');
      }
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
}

startServer();

// ============================================
// Graceful Shutdown
// ============================================
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (dbConnection) closeDatabase();
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down gracefully...');
  if (dbConnection) closeDatabase();
  process.exit(0);
});
