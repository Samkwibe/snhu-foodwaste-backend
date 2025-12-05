const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const authMiddleware = require('../middleware/authMiddleware');

// Apply authentication middleware to all routes
router.use(authMiddleware.authenticate);

// Analytics routes
router.get('/dashboard', analyticsController.getDashboardAnalytics);
router.get('/weekly-report', analyticsController.getWeeklyReport);
router.get('/trends', analyticsController.getTrends);
router.get('/leaderboard', analyticsController.getLeaderboard);

module.exports = router;

