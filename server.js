require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

// Initialize Firebase FIRST before any imports that use it
const { initializeFirebase, connectFirestore } = require('./config/firebase');
initializeFirebase();

// Database connections
const connectDB = require('./config/db');

// Import routes AFTER Firebase is initialized
const authRoutes = require('./routes/authRoutes');
const foodWasteRoutes = require('./routes/foodWasteRoutes');
const adminRoutes = require('./routes/adminRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');

// Initialize Express app
const app = express();

// Database connections
connectDB(); // For MongoDB if you're using it (optional)
connectFirestore(); // For Firestore

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later'
});

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGINS?.split(',') || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(helmet());
app.use(morgan('dev'));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Apply rate limiting to API routes
app.use('/api/', apiLimiter);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/food-waste', foodWasteRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/feedback', feedbackRoutes);

// Health check endpoint with service status
app.get('/health', async (req, res) => {
  const healthcheck = {
    status: 'UP',
    timestamp: Date.now(),
    checks: [
      { name: 'Database', status: 'UP' },
      { name: 'Firestore', status: 'UP' },
      { name: 'Authentication', status: 'UP' }
    ]
  };
  
  try {
    // Add actual service checks here
    res.status(200).json(healthcheck);
  } catch (e) {
    healthcheck.status = 'DOWN';
    healthcheck.checks.find(c => c.name === 'Database').status = 'DOWN';
    res.status(503).json(healthcheck);
  }
});

// API documentation route
app.get('/api-docs', (req, res) => {
  res.status(200).json({
    documentation: {
      auth: `${process.env.API_BASE_URL}/api/auth`,
      foodWaste: `${process.env.API_BASE_URL}/api/food-waste`,
      admin: `${process.env.API_BASE_URL}/api/admin`
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    suggestion: 'Check /api-docs for available endpoints'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  
  // Handle Firebase authentication errors
  if (err.code && err.code.startsWith('auth/')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication error',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
  
  // Handle Firestore permission errors
  if (err.code === 'permission-denied') {
    return res.status(403).json({
      success: false,
      message: 'Permission denied',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
  server.close(() => process.exit(1));
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully');
  server.close(() => {
    console.log('Process terminated');
  });
});