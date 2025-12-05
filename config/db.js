const mongoose = require('mongoose');

// MongoDB connection (optional - only if you want to use MongoDB alongside Firebase)
const connectDB = async () => {
  // If no MongoDB URI is provided, skip MongoDB connection
  if (!process.env.MONGODB_URI) {
    console.log('📝 MongoDB URI not configured. Skipping MongoDB connection.');
    console.log('   Using Firebase Firestore as primary database.');
    return;
  }

  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    // Don't exit if MongoDB fails - we can still use Firestore
    console.log('   Continuing with Firebase Firestore only...');
  }
};

module.exports = connectDB;
