const validator = require('validator');

// Validate email
const validateEmail = (email) => {
  if (!email || !validator.isEmail(email)) {
    return { valid: false, message: 'Invalid email address' };
  }
  return { valid: true };
};

// Validate password
const validatePassword = (password) => {
  if (!password) {
    return { valid: false, message: 'Password is required' };
  }
  if (password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters' };
  }
  return { valid: true };
};

// Validate food waste entry
const validateFoodWasteEntry = (req, res, next) => {
  const { wasteWeight, wasteDate, wasteLocation } = req.body;
  const errors = [];

  // Validate waste weight
  if (!wasteWeight) {
    errors.push('Waste weight is required');
  } else if (isNaN(wasteWeight) || parseFloat(wasteWeight) < 0) {
    errors.push('Waste weight must be a positive number');
  } else if (parseFloat(wasteWeight) > 1000) {
    errors.push('Waste weight seems unusually high (max 1000 lbs)');
  }

  // Validate waste date
  if (!wasteDate) {
    errors.push('Waste date is required');
  } else {
    const date = new Date(wasteDate);
    if (isNaN(date.getTime())) {
      errors.push('Invalid date format');
    }
    // Check if date is not in the future
    if (date > new Date()) {
      errors.push('Waste date cannot be in the future');
    }
    // Check if date is not too old (more than 1 year)
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    if (date < oneYearAgo) {
      errors.push('Waste date cannot be more than 1 year old');
    }
  }

  // Validate waste location
  if (!wasteLocation) {
    errors.push('Waste location is required');
  } else if (wasteLocation.trim().length < 3) {
    errors.push('Location must be at least 3 characters');
  } else if (wasteLocation.length > 100) {
    errors.push('Location must be less than 100 characters');
  }

  // Validate optional fields
  const { relativeHumidity, phLevel } = req.body;

  if (relativeHumidity !== undefined && relativeHumidity !== null) {
    const humidity = parseFloat(relativeHumidity);
    if (isNaN(humidity) || humidity < 0 || humidity > 100) {
      errors.push('Relative humidity must be between 0 and 100');
    }
  }

  if (phLevel !== undefined && phLevel !== null) {
    const ph = parseFloat(phLevel);
    if (isNaN(ph) || ph < 0 || ph > 14) {
      errors.push('pH level must be between 0 and 14');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors
    });
  }

  next();
};

// Validate feedback
const validateFeedback = (req, res, next) => {
  const { message, rating } = req.body;
  const errors = [];

  if (!message || message.trim().length === 0) {
    errors.push('Feedback message is required');
  } else if (message.length < 10) {
    errors.push('Feedback message must be at least 10 characters');
  } else if (message.length > 1000) {
    errors.push('Feedback message must be less than 1000 characters');
  }

  if (rating !== undefined && rating !== null) {
    const ratingNum = parseInt(rating);
    if (isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      errors.push('Rating must be between 1 and 5');
    }
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors
    });
  }

  next();
};

// Validate user signup
const validateSignup = (req, res, next) => {
  const { email, password, displayName, role } = req.body;
  const errors = [];

  // Validate email
  const emailValidation = validateEmail(email);
  if (!emailValidation.valid) {
    errors.push(emailValidation.message);
  }

  // Validate password
  const passwordValidation = validatePassword(password);
  if (!passwordValidation.valid) {
    errors.push(passwordValidation.message);
  }

  // Validate display name
  if (displayName) {
    if (displayName.length < 2) {
      errors.push('Display name must be at least 2 characters');
    } else if (displayName.length > 50) {
      errors.push('Display name must be less than 50 characters');
    }
    // Check for special characters
    if (!/^[a-zA-Z\s'-]+$/.test(displayName)) {
      errors.push('Display name can only contain letters, spaces, hyphens, and apostrophes');
    }
  }

  // Validate role
  if (role && !['admin', 'staff', 'student'].includes(role)) {
    errors.push('Invalid role. Must be: admin, staff, or student');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors
    });
  }

  next();
};

// Sanitize input (prevent XSS)
const sanitizeInput = (req, res, next) => {
  // Sanitize all string fields in body
  if (req.body) {
    Object.keys(req.body).forEach(key => {
      if (typeof req.body[key] === 'string') {
        // Remove HTML tags and trim
        req.body[key] = validator.stripLow(
          validator.escape(req.body[key].trim())
        );
      }
    });
  }

  next();
};

// Validate MongoDB ObjectId (if using MongoDB)
const validateObjectId = (req, res, next) => {
  const { id } = req.params;
  
  if (!id || id.length < 10) {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format'
    });
  }

  next();
};

// Validate query parameters for pagination
const validatePagination = (req, res, next) => {
  const { limit, offset, page } = req.query;

  if (limit) {
    const limitNum = parseInt(limit);
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Limit must be between 1 and 1000'
      });
    }
  }

  if (offset) {
    const offsetNum = parseInt(offset);
    if (isNaN(offsetNum) || offsetNum < 0) {
      return res.status(400).json({
        success: false,
        message: 'Offset must be a non-negative number'
      });
    }
  }

  if (page) {
    const pageNum = parseInt(page);
    if (isNaN(pageNum) || pageNum < 1) {
      return res.status(400).json({
        success: false,
        message: 'Page must be a positive number'
      });
    }
  }

  next();
};

// Validate date range
const validateDateRange = (req, res, next) => {
  const { startDate, endDate } = req.query;

  if (startDate) {
    const start = new Date(startDate);
    if (isNaN(start.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid start date format'
      });
    }
  }

  if (endDate) {
    const end = new Date(endDate);
    if (isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid end date format'
      });
    }
  }

  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      return res.status(400).json({
        success: false,
        message: 'End date must be after start date'
      });
    }
  }

  next();
};

module.exports = {
  validateEmail,
  validatePassword,
  validateFoodWasteEntry,
  validateFeedback,
  validateSignup,
  sanitizeInput,
  validateObjectId,
  validatePagination,
  validateDateRange
};

