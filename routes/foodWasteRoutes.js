const express = require('express');
const router = express.Router();
const foodWasteController = require('../controllers/foodWasteController');
const authMiddleware = require('../middleware/authMiddleware');
const { validateFoodWasteEntry, validatePagination, validateDateRange, validateObjectId } = require('../middleware/validation');

// Apply authentication middleware to all routes
router.use(authMiddleware.authenticate);

// Food waste routes with validation
router.post('/', validateFoodWasteEntry, foodWasteController.createEntry);
router.get('/', validatePagination, validateDateRange, foodWasteController.getEntries);
router.put('/:id', validateObjectId, validateFoodWasteEntry, foodWasteController.updateEntry);
router.delete('/:id', validateObjectId, foodWasteController.deleteEntry);
router.get('/analytics', validateDateRange, foodWasteController.getAnalytics);

module.exports = router;