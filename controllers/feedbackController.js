const admin = require('firebase-admin');
const db = admin.firestore();

// Submit new feedback
exports.submitFeedback = async (req, res) => {
  try {
    const { message, category = 'general', rating } = req.body;

    if (!message || message.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Feedback message is required'
      });
    }

    const feedbackData = {
      message: message.trim(),
      category,
      rating: rating ? parseInt(rating) : null,
      userId: req.user.uid,
      userEmail: req.user.email,
      userName: req.user.displayName || req.user.email,
      status: 'pending', // pending, reviewed, resolved
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    const docRef = await db.collection('feedback').add(feedbackData);

    res.status(201).json({
      success: true,
      message: 'Feedback submitted successfully',
      data: {
        id: docRef.id,
        ...feedbackData
      }
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit feedback',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get all feedback (admin/staff only)
exports.getAllFeedback = async (req, res) => {
  try {
    const { status, category, limit = 50 } = req.query;

    let query = db.collection('feedback');

    // Apply filters
    if (status) {
      query = query.where('status', '==', status);
    }
    if (category) {
      query = query.where('category', '==', category);
    }

    // Order and limit
    query = query.orderBy('createdAt', 'desc').limit(parseInt(limit));

    const snapshot = await query.get();
    const feedbackList = [];

    snapshot.forEach(doc => {
      const data = doc.data();
      feedbackList.push({
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate().toISOString(),
        updatedAt: data.updatedAt?.toDate().toISOString()
      });
    });

    res.status(200).json({
      success: true,
      count: feedbackList.length,
      data: feedbackList
    });
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch feedback',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get feedback by ID
exports.getFeedbackById = async (req, res) => {
  try {
    const { id } = req.params;

    const doc = await db.collection('feedback').doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Feedback not found'
      });
    }

    // Check if user has permission to view this feedback
    const feedbackData = doc.data();
    if (feedbackData.userId !== req.user.uid && !['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this feedback'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        id: doc.id,
        ...feedbackData,
        createdAt: feedbackData.createdAt?.toDate().toISOString(),
        updatedAt: feedbackData.updatedAt?.toDate().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching feedback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch feedback',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Update feedback status (admin/staff only)
exports.updateFeedbackStatus = async (req, res) => {
  try {
    if (!['admin', 'staff'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only admin and staff can update feedback status'
      });
    }

    const { id } = req.params;
    const { status, response } = req.body;

    if (!['pending', 'reviewed', 'resolved'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be: pending, reviewed, or resolved'
      });
    }

    const updateData = {
      status,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      reviewedBy: req.user.uid,
      reviewerEmail: req.user.email
    };

    if (response) {
      updateData.response = response;
    }

    await db.collection('feedback').doc(id).update(updateData);

    res.status(200).json({
      success: true,
      message: 'Feedback status updated successfully',
      data: { id, ...updateData }
    });
  } catch (error) {
    console.error('Error updating feedback status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update feedback status',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Delete feedback (admin only)
exports.deleteFeedback = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can delete feedback'
      });
    }

    const { id } = req.params;

    const doc = await db.collection('feedback').doc(id).get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Feedback not found'
      });
    }

    await db.collection('feedback').doc(id).delete();

    res.status(200).json({
      success: true,
      message: 'Feedback deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting feedback:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete feedback',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

