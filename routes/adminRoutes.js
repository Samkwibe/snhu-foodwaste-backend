const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middleware/authMiddleware');

// Apply authentication middleware to all routes
router.use(authMiddleware.authenticate);

// Admin routes - all require admin role (checked in controllers)
router.get('/users', adminController.getAllUsers);
router.put('/users/:userId/role', adminController.updateUserRole);
router.delete('/users/:userId', adminController.deleteUser);
router.get('/stats', adminController.getSystemStats);
router.get('/export', adminController.exportData);
router.post('/bulk-delete', adminController.bulkDeleteEntries);

module.exports = router;

