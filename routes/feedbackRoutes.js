const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedbackController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateFeedback, sanitizeInput, validateObjectId, validatePagination } = require('../middleware/validation');

// Apply authentication to all feedback routes
router.use(authMiddleware.authenticate);

// Feedback routes with validation
router.post('/', sanitizeInput, validateFeedback, feedbackController.submitFeedback);
router.get('/', validatePagination, feedbackController.getAllFeedback);
router.get('/:id', validateObjectId, feedbackController.getFeedbackById);
router.put('/:id/status', validateObjectId, sanitizeInput, feedbackController.updateFeedbackStatus);
router.delete('/:id', validateObjectId, feedbackController.deleteFeedback);

module.exports = router;

