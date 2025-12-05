const admin = require('firebase-admin');
const db = admin.firestore();

// Create a new food waste entry
exports.createEntry = async (req, res) => {
  try {
    const { wasteWeight, wasteDate, wasteLocation, relativeHumidity, phLevel, notes } = req.body;
    
    // Validation
    if (!wasteWeight || !wasteDate || !wasteLocation) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: wasteWeight, wasteDate, wasteLocation'
      });
    }

    const entryData = {
      wasteWeight: parseFloat(wasteWeight),
      wasteDate: admin.firestore.Timestamp.fromDate(new Date(wasteDate)),
      wasteLocation,
      relativeHumidity: relativeHumidity ? parseFloat(relativeHumidity) : null,
      phLevel: phLevel ? parseFloat(phLevel) : null,
      notes: notes || '',
      staffId: req.user.uid,
      staffEmail: req.user.email,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      published: true
    };

    const docRef = await db.collection('foodWasteEntries').add(entryData);

    res.status(201).json({
      success: true,
      message: 'Food waste entry created successfully',
      data: {
        id: docRef.id,
        ...entryData,
        wasteDate: new Date(wasteDate).toISOString()
      }
    });
  } catch (error) {
    console.error('Error creating food waste entry:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create food waste entry',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get food waste entries with filtering and pagination
exports.getEntries = async (req, res) => {
  try {
    const { 
      startDate, 
      endDate, 
      location, 
      limit = 100, 
      orderByField = 'wasteDate',
      orderDirection = 'desc' 
    } = req.query;

    let query = db.collection('foodWasteEntries');

    // Apply filters
    if (startDate) {
      query = query.where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(new Date(startDate)));
    }
    if (endDate) {
      query = query.where('wasteDate', '<=', admin.firestore.Timestamp.fromDate(new Date(endDate)));
    }
    if (location) {
      query = query.where('wasteLocation', '==', location);
    }

    // Apply ordering and limit
    query = query.orderBy(orderByField, orderDirection).limit(parseInt(limit));

    const snapshot = await query.get();
    
    const entries = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      entries.push({
        id: doc.id,
        ...data,
        wasteDate: data.wasteDate?.toDate().toISOString(),
        createdAt: data.createdAt?.toDate().toISOString(),
        updatedAt: data.updatedAt?.toDate().toISOString()
      });
    });

    res.status(200).json({
      success: true,
      count: entries.length,
      data: entries
    });
  } catch (error) {
    console.error('Error fetching food waste entries:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch food waste entries',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Update a food waste entry
exports.updateEntry = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    // Check if entry exists
    const docRef = db.collection('foodWasteEntries').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Food waste entry not found'
      });
    }

    // Check authorization (only creator or admin can update)
    const existingData = doc.data();
    if (existingData.staffId !== req.user.uid && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this entry'
      });
    }

    // Prepare updates
    const updateData = {
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    };

    if (updates.wasteWeight) updateData.wasteWeight = parseFloat(updates.wasteWeight);
    if (updates.wasteDate) updateData.wasteDate = admin.firestore.Timestamp.fromDate(new Date(updates.wasteDate));
    if (updates.wasteLocation) updateData.wasteLocation = updates.wasteLocation;
    if (updates.relativeHumidity !== undefined) updateData.relativeHumidity = parseFloat(updates.relativeHumidity);
    if (updates.phLevel !== undefined) updateData.phLevel = parseFloat(updates.phLevel);
    if (updates.notes !== undefined) updateData.notes = updates.notes;

    await docRef.update(updateData);

    res.status(200).json({
      success: true,
      message: 'Food waste entry updated successfully',
      data: { id, ...updateData }
    });
  } catch (error) {
    console.error('Error updating food waste entry:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update food waste entry',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Delete a food waste entry
exports.deleteEntry = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if entry exists
    const docRef = db.collection('foodWasteEntries').doc(id);
    const doc = await docRef.get();

    if (!doc.exists) {
      return res.status(404).json({
        success: false,
        message: 'Food waste entry not found'
      });
    }

    // Check authorization
    const existingData = doc.data();
    if (existingData.staffId !== req.user.uid && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this entry'
      });
    }

    await docRef.delete();

    res.status(200).json({
      success: true,
      message: 'Food waste entry deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting food waste entry:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete food waste entry',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get analytics for a specific time period
exports.getAnalytics = async (req, res) => {
  try {
    const { startDate, endDate, location } = req.query;

    let query = db.collection('foodWasteEntries');

    if (startDate) {
      query = query.where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(new Date(startDate)));
    }
    if (endDate) {
      query = query.where('wasteDate', '<=', admin.firestore.Timestamp.fromDate(new Date(endDate)));
    }
    if (location) {
      query = query.where('wasteLocation', '==', location);
    }

    const snapshot = await query.get();
    
    let totalWaste = 0;
    let count = 0;
    const locationStats = {};
    const dailyStats = {};

    snapshot.forEach(doc => {
      const data = doc.data();
      const weight = parseFloat(data.wasteWeight) || 0;
      totalWaste += weight;
      count++;

      // Location stats
      if (!locationStats[data.wasteLocation]) {
        locationStats[data.wasteLocation] = { count: 0, totalWeight: 0 };
      }
      locationStats[data.wasteLocation].count++;
      locationStats[data.wasteLocation].totalWeight += weight;

      // Daily stats
      const dateKey = data.wasteDate?.toDate().toISOString().split('T')[0];
      if (dateKey) {
        if (!dailyStats[dateKey]) {
          dailyStats[dateKey] = { count: 0, totalWeight: 0 };
        }
        dailyStats[dateKey].count++;
        dailyStats[dateKey].totalWeight += weight;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        totalWaste: totalWaste.toFixed(2),
        averageWaste: count > 0 ? (totalWaste / count).toFixed(2) : 0,
        totalEntries: count,
        locationStats,
        dailyStats
      }
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch analytics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

