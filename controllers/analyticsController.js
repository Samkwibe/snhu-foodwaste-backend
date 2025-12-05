const admin = require('firebase-admin');
const db = admin.firestore();

// Get dashboard analytics
exports.getDashboardAnalytics = async (req, res) => {
  try {
    const { period = '7', location } = req.query;
    
    // Calculate date range
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    let query = db.collection('foodWasteEntries')
      .where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(startDate))
      .where('wasteDate', '<=', admin.firestore.Timestamp.fromDate(endDate));

    if (location) {
      query = query.where('wasteLocation', '==', location);
    }

    const snapshot = await query.get();
    
    // Initialize analytics data
    const analytics = {
      totalWaste: 0,
      averageDaily: 0,
      totalEntries: snapshot.size,
      locations: {},
      dailyTrend: {},
      weeklyComparison: {},
      environmentalImpact: {}
    };

    // Process each entry
    snapshot.forEach(doc => {
      const data = doc.data();
      const weight = parseFloat(data.wasteWeight) || 0;
      const dateKey = data.wasteDate?.toDate().toISOString().split('T')[0];
      
      analytics.totalWaste += weight;

      // Location breakdown
      if (!analytics.locations[data.wasteLocation]) {
        analytics.locations[data.wasteLocation] = {
          count: 0,
          weight: 0,
          avgHumidity: 0,
          avgPh: 0
        };
      }
      analytics.locations[data.wasteLocation].count++;
      analytics.locations[data.wasteLocation].weight += weight;
      if (data.relativeHumidity) {
        analytics.locations[data.wasteLocation].avgHumidity += parseFloat(data.relativeHumidity);
      }
      if (data.phLevel) {
        analytics.locations[data.wasteLocation].avgPh += parseFloat(data.phLevel);
      }

      // Daily trend
      if (dateKey) {
        if (!analytics.dailyTrend[dateKey]) {
          analytics.dailyTrend[dateKey] = { count: 0, weight: 0 };
        }
        analytics.dailyTrend[dateKey].count++;
        analytics.dailyTrend[dateKey].weight += weight;
      }
    });

    // Calculate averages
    analytics.averageDaily = analytics.totalWaste / parseInt(period);
    
    Object.keys(analytics.locations).forEach(location => {
      const loc = analytics.locations[location];
      loc.avgHumidity = loc.avgHumidity / loc.count;
      loc.avgPh = loc.avgPh / loc.count;
    });

    // Environmental impact calculations
    analytics.environmentalImpact = {
      co2Reduction: (analytics.totalWaste * 0.25).toFixed(2), // kg CO2
      waterSaved: (analytics.totalWaste * 100).toFixed(0), // liters
      energySaved: (analytics.totalWaste * 10).toFixed(0), // hours of laptop power
      treeEquivalent: (analytics.totalWaste * 0.01).toFixed(2) // trees saved
    };

    res.status(200).json({
      success: true,
      period: `${period} days`,
      data: analytics
    });
  } catch (error) {
    console.error('Error fetching dashboard analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch analytics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get weekly report
exports.getWeeklyReport = async (req, res) => {
  try {
    const userId = req.user.uid;
    
    // Get last 7 days
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 7);

    // Get previous week for comparison
    const prevWeekEnd = new Date(startDate);
    const prevWeekStart = new Date(prevWeekEnd);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);

    // Current week data
    const currentWeekSnapshot = await db.collection('foodWasteEntries')
      .where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(startDate))
      .where('wasteDate', '<=', admin.firestore.Timestamp.fromDate(endDate))
      .get();

    // Previous week data
    const prevWeekSnapshot = await db.collection('foodWasteEntries')
      .where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(prevWeekStart))
      .where('wasteDate', '<', admin.firestore.Timestamp.fromDate(startDate))
      .get();

    const report = {
      currentWeek: {
        totalWaste: 0,
        entries: currentWeekSnapshot.size,
        dailyBreakdown: {}
      },
      previousWeek: {
        totalWaste: 0,
        entries: prevWeekSnapshot.size
      },
      comparison: {}
    };

    // Process current week
    currentWeekSnapshot.forEach(doc => {
      const data = doc.data();
      const weight = parseFloat(data.wasteWeight) || 0;
      report.currentWeek.totalWaste += weight;
      
      const day = data.wasteDate?.toDate().toLocaleDateString('en-US', { weekday: 'short' });
      if (!report.currentWeek.dailyBreakdown[day]) {
        report.currentWeek.dailyBreakdown[day] = 0;
      }
      report.currentWeek.dailyBreakdown[day] += weight;
    });

    // Process previous week
    prevWeekSnapshot.forEach(doc => {
      const data = doc.data();
      report.previousWeek.totalWaste += parseFloat(data.wasteWeight) || 0;
    });

    // Calculate comparisons
    report.comparison = {
      wasteChange: report.currentWeek.totalWaste - report.previousWeek.totalWaste,
      wasteChangePercent: report.previousWeek.totalWaste > 0 
        ? ((report.currentWeek.totalWaste - report.previousWeek.totalWaste) / report.previousWeek.totalWaste * 100).toFixed(1)
        : 0,
      entriesChange: report.currentWeek.entries - report.previousWeek.entries
    };

    res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('Error generating weekly report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate weekly report',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get trends over time
exports.getTrends = async (req, res) => {
  try {
    const { period = '30', groupBy = 'day' } = req.query;
    
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    const snapshot = await db.collection('foodWasteEntries')
      .where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(startDate))
      .where('wasteDate', '<=', admin.firestore.Timestamp.fromDate(endDate))
      .orderBy('wasteDate', 'asc')
      .get();

    const trends = {
      labels: [],
      weights: [],
      humidityLevels: [],
      phLevels: [],
      counts: []
    };

    const groupedData = {};

    snapshot.forEach(doc => {
      const data = doc.data();
      const date = data.wasteDate?.toDate();
      
      let groupKey;
      if (groupBy === 'week') {
        // Group by week
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        groupKey = weekStart.toISOString().split('T')[0];
      } else if (groupBy === 'month') {
        // Group by month
        groupKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      } else {
        // Group by day
        groupKey = date.toISOString().split('T')[0];
      }

      if (!groupedData[groupKey]) {
        groupedData[groupKey] = {
          weight: 0,
          humidity: 0,
          ph: 0,
          count: 0,
          humidityCount: 0,
          phCount: 0
        };
      }

      groupedData[groupKey].weight += parseFloat(data.wasteWeight) || 0;
      groupedData[groupKey].count++;
      
      if (data.relativeHumidity) {
        groupedData[groupKey].humidity += parseFloat(data.relativeHumidity);
        groupedData[groupKey].humidityCount++;
      }
      if (data.phLevel) {
        groupedData[groupKey].ph += parseFloat(data.phLevel);
        groupedData[groupKey].phCount++;
      }
    });

    // Format for charts
    Object.keys(groupedData).sort().forEach(key => {
      const data = groupedData[key];
      trends.labels.push(key);
      trends.weights.push(data.weight.toFixed(2));
      trends.counts.push(data.count);
      trends.humidityLevels.push(
        data.humidityCount > 0 ? (data.humidity / data.humidityCount).toFixed(1) : 0
      );
      trends.phLevels.push(
        data.phCount > 0 ? (data.ph / data.phCount).toFixed(1) : 0
      );
    });

    res.status(200).json({
      success: true,
      data: trends
    });
  } catch (error) {
    console.error('Error fetching trends:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch trends',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get leaderboard (top waste reducers)
exports.getLeaderboard = async (req, res) => {
  try {
    const { period = '30' } = req.query;
    
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(period));

    const snapshot = await db.collection('foodWasteEntries')
      .where('wasteDate', '>=', admin.firestore.Timestamp.fromDate(startDate))
      .where('wasteDate', '<=', admin.firestore.Timestamp.fromDate(endDate))
      .get();

    const staffStats = {};

    snapshot.forEach(doc => {
      const data = doc.data();
      const staffId = data.staffId || 'unknown';
      
      if (!staffStats[staffId]) {
        staffStats[staffId] = {
          staffId,
          staffEmail: data.staffEmail || 'unknown',
          totalWaste: 0,
          entries: 0
        };
      }

      staffStats[staffId].totalWaste += parseFloat(data.wasteWeight) || 0;
      staffStats[staffId].entries++;
    });

    // Convert to array and sort
    const leaderboard = Object.values(staffStats)
      .sort((a, b) => b.entries - a.entries)
      .slice(0, 10)
      .map((staff, index) => ({
        rank: index + 1,
        ...staff,
        totalWaste: staff.totalWaste.toFixed(2),
        avgWaste: (staff.totalWaste / staff.entries).toFixed(2)
      }));

    res.status(200).json({
      success: true,
      data: leaderboard
    });
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch leaderboard',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

