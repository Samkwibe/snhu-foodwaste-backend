const { initializeFirebaseAdmin, admin } = require('../firebase/firebaseAdmin');

// Initialize Firebase on module load
const initializeFirebase = () => {
  try {
    initializeFirebaseAdmin();
    console.log('Firebase configuration loaded');
  } catch (error) {
    console.error('Failed to initialize Firebase:', error);
    process.exit(1);
  }
};

// Get Firestore database instance
const getFirestore = () => {
  return admin.firestore();
};

// Get Firebase Auth instance
const getAuth = () => {
  return admin.auth();
};

// Firestore connection check
const connectFirestore = async () => {
  try {
    const db = getFirestore();
    // Test connection by attempting to read from a collection
    await db.collection('_health_check').limit(1).get();
    console.log('✅ Firestore connection established');
  } catch (error) {
    console.error('❌ Firestore connection failed:', error.message);
  }
};

module.exports = {
  initializeFirebase,
  connectFirestore,
  getFirestore,
  getAuth,
  admin
};
