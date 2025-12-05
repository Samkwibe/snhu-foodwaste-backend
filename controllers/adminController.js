const admin = require('firebase-admin');
const db = admin.firestore();

// Get all users (admin only)
exports.getAllUsers = async (req, res) => {
  try {
    // Check if user is admin
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const usersSnapshot = await db.collection('users').get();
    const users = [];

    usersSnapshot.forEach(doc => {
      const userData = doc.data();
      users.push({
        id: doc.id,
        email: userData.email,
        role: userData.role,
        displayName: userData.displayName,
        createdAt: userData.createdAt?.toDate().toISOString(),
        lastLogin: userData.lastLogin?.toDate().toISOString()
      });
    });

    res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Update user role
exports.updateUserRole = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const { userId } = req.params;
    const { role } = req.body;

    if (!['admin', 'staff', 'student'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be admin, staff, or student.'
      });
    }

    // Update custom claims
    await admin.auth().setCustomUserClaims(userId, { role });

    // Update Firestore
    await db.collection('users').doc(userId).update({
      role,
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.status(200).json({
      success: true,
      message: `User role updated to ${role}`,
      data: { userId, role }
    });
  } catch (error) {
    console.error('Error updating user role:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user role',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Delete user
exports.deleteUser = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const { userId } = req.params;

    // Delete from Firebase Auth
    await admin.auth().deleteUser(userId);

    // Delete from Firestore
    await db.collection('users').doc(userId).delete();

    res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get system statistics
exports.getSystemStats = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    // Get counts from collections
    const [usersSnapshot, entriesSnapshot, feedbackSnapshot] = await Promise.all([
      db.collection('users').count().get(),
      db.collection('foodWasteEntries').count().get(),
      db.collection('feedback').count().get()
    ]);

    // Get recent entries for trend
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentEntriesSnapshot = await db.collection('foodWasteEntries')
      .where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(thirtyDaysAgo))
      .get();

    let totalWaste = 0;
    recentEntriesSnapshot.forEach(doc => {
      totalWaste += parseFloat(doc.data().wasteWeight) || 0;
    });

    const stats = {
      totalUsers: usersSnapshot.data().count,
      totalEntries: entriesSnapshot.data().count,
      totalFeedback: feedbackSnapshot.data().count,
      last30Days: {
        entries: recentEntriesSnapshot.size,
        totalWaste: totalWaste.toFixed(2),
        averageDaily: (totalWaste / 30).toFixed(2)
      },
      systemHealth: {
        status: 'healthy',
        uptime: process.uptime(),
        memory: process.memoryUsage()
      }
    };

    res.status(200).json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error fetching system stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch system statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Export data
exports.exportData = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const { collection: collectionName, format = 'json' } = req.query;

    if (!collectionName) {
      return res.status(400).json({
        success: false,
        message: 'Collection name is required'
      });
    }

    const snapshot = await db.collection(collectionName).get();
    const data = [];

    snapshot.forEach(doc => {
      const docData = doc.data();
      // Convert Firestore timestamps to ISO strings
      Object.keys(docData).forEach(key => {
        if (docData[key] && typeof docData[key].toDate === 'function') {
          docData[key] = docData[key].toDate().toISOString();
        }
      });
      data.push({ id: doc.id, ...docData });
    });

    if (format === 'csv') {
      // Convert to CSV
      if (data.length === 0) {
        return res.status(200).send('No data available');
      }

      const headers = Object.keys(data[0]);
      const csvRows = [
        headers.join(','),
        ...data.map(row => headers.map(header => 
          JSON.stringify(row[header] || '')
        ).join(','))
      ];

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${collectionName}-export.csv"`);
      res.status(200).send(csvRows.join('\n'));
    } else {
      // Return as JSON
      res.status(200).json({
        success: true,
        collection: collectionName,
        count: data.length,
        data
      });
    }
  } catch (error) {
    console.error('Error exporting data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to export data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Bulk delete entries
exports.bulkDeleteEntries = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Admin privileges required.'
      });
    }

    const { entryIds } = req.body;

    if (!Array.isArray(entryIds) || entryIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'entryIds must be a non-empty array'
      });
    }

    // Batch delete (max 500 at a time)
    const batch = db.batch();
    entryIds.slice(0, 500).forEach(id => {
      batch.delete(db.collection('foodWasteEntries').doc(id));
    });

    await batch.commit();

    res.status(200).json({
      success: true,
      message: `Successfully deleted ${Math.min(entryIds.length, 500)} entries`
    });
  } catch (error) {
    console.error('Error bulk deleting entries:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete entries',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

