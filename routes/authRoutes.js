const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateSignup, sanitizeInput } = require('../middleware/validation');

// Public routes with validation
router.post('/signup', sanitizeInput, validateSignup, authController.signup);
router.post('/login', authController.login);
router.post('/forgot-password', sanitizeInput, authController.forgotPassword);

// Protected routes
router.use(authMiddleware.authenticate);
router.post('/logout', authController.logout);
router.post('/change-password', authController.changePassword);
router.get('/me', authController.getCurrentUser);
router.put('/me', sanitizeInput, authController.updateProfile);

module.exports = router;

