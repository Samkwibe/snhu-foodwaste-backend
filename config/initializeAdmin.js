const { auth, db } = require('./firebase');
const { createUserWithEmailAndPassword } = require('firebase/auth');
const { doc, setDoc } = require('firebase/firestore');

async function initializeAdmin() {
  try {
    // Create auth user
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      process.env.ADMIN_EMAIL,
      process.env.ADMIN_PASSWORD
    );
    
    // Create user document
    await setDoc(doc(db, 'users', userCredential.user.uid), {
      email: process.env.ADMIN_EMAIL,
      role: 'admin',
      createdAt: new Date(),
      updatedAt: new Date()
    });

    console.log('Admin user created successfully!');
  } catch (error) {
    console.error('Error creating admin user:', error);
  }
}

initializeAdmin();