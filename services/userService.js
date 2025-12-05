// userService.js
import {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    serverTimestamp,
    writeBatch,
    collection,
    query,
    where,
    getDocs,
    getCountFromServer
  } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";
  
  import {
    getAuth,
    createUserWithEmailAndPassword,
    updatePassword,
    updateEmail,
    onAuthStateChanged
  } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
  
  import { db, auth } from './firebase.js';
  
  // User roles constants
  const ROLES = {
    STUDENT: 'student',
    STAFF: 'staff',
    ADMIN: 'admin'
  };
  
  // Cache user profiles to reduce Firestore reads
  const userCache = new Map();
  let currentUser = null;
  
  // Initialize auth state listener
  const initAuthListener = (callback) => {
    return onAuthStateChanged(auth, async (user) => {
      currentUser = user;
      if (user) {
        // Preload user profile to cache
        await getUserProfile(user.uid);
      }
      callback(user);
    });
  };
  
  // Create new user with profile (optimized for sign-up flow)
  const createUserWithProfile = async (email, password, name, role = ROLES.STUDENT) => {
    try {
      // 1. Create auth account
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const { uid } = userCredential.user;
  
      // 2. Create profile document in a batch
      const batch = writeBatch(db);
      const userRef = doc(db, "users", uid);
      
      batch.set(userRef, {
        name,
        email,
        role,
        themePreference: 'light',
        notificationPreferences: {
          email: true,
          sms: false,
          push: true,
          highPriority: true
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
  
      // 3. Add to staff collection if needed
      if (role === ROLES.STAFF || role === ROLES.ADMIN) {
        const staffRef = doc(db, "staff", uid);
        batch.set(staffRef, {
          isAdmin: role === ROLES.ADMIN,
          createdAt: serverTimestamp()
        });
      }
  
      await batch.commit();
      
      // Update cache
      userCache.set(uid, {
        uid,
        name,
        email,
        role,
        themePreference: 'light'
      });
  
      return userCredential.user;
    } catch (error) {
      console.error("Error creating user:", error);
      throw error;
    }
  };
  
  // Get user profile with cache-first strategy
  const getUserProfile = async (uid) => {
    // Check cache first
    if (userCache.has(uid)) {
      return userCache.get(uid);
    }
  
    try {
      const userRef = doc(db, "users", uid);
      const snapshot = await getDoc(userRef);
  
      if (snapshot.exists()) {
        const data = snapshot.data();
        userCache.set(uid, data); // Update cache
        return data;
      }
      return null;
    } catch (error) {
      console.error("Error getting user profile:", error);
      throw error;
    }
  };
  
  // Update user profile with batched writes
  const updateUserProfile = async (uid, updates) => {
    try {
      const userRef = doc(db, "users", uid);
      await updateDoc(userRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });
  
      // Update cache
      if (userCache.has(uid)) {
        const cached = userCache.get(uid);
        userCache.set(uid, { ...cached, ...updates });
      } else {
        await getUserProfile(uid); // Refresh cache
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      throw error;
    }
  };
  
  // Change user email (both auth and profile)
  const changeUserEmail = async (user, newEmail) => {
    try {
      // Update auth
      await updateEmail(user, newEmail);
      
      // Update profile
      await updateUserProfile(user.uid, { email: newEmail });
      
      return true;
    } catch (error) {
      console.error("Error changing email:", error);
      throw error;
    }
  };
  
  // Change password (auth only)
  const changeUserPassword = async (user, newPassword) => {
    try {
      await updatePassword(user, newPassword);
      return true;
    } catch (error) {
      console.error("Error changing password:", error);
      throw error;
    }
  };
  
  // Check user role with cache support
  const checkUserRole = async (uid, expectedRole) => {
    try {
      const profile = await getUserProfile(uid);
      return profile?.role === expectedRole;
    } catch (error) {
      console.error("Error checking role:", error);
      return false;
    }
  };
  
  // Check if user is staff/admin
  const isStaffUser = async (uid) => {
    try {
      const staffRef = doc(db, "staff", uid);
      const snapshot = await getDoc(staffRef);
      return snapshot.exists();
    } catch (error) {
      console.error("Error checking staff status:", error);
      return false;
    }
  };
  
  // Get all staff members (admin only)
  const getStaffMembers = async () => {
    try {
      const q = query(collection(db, "users"), where("role", "in", [ROLES.STAFF, ROLES.ADMIN]));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error("Error getting staff members:", error);
      throw error;
    }
  };
  
  // Get user count by role (admin only)
  const getUserCountByRole = async (role) => {
    try {
      const q = query(collection(db, "users"), where("role", "==", role));
      const snapshot = await getCountFromServer(q);
      return snapshot.data().count;
    } catch (error) {
      console.error("Error getting user count:", error);
      throw error;
    }
  };
  
  // Clear user cache (for logout or refresh)
  const clearUserCache = () => {
    userCache.clear();
    currentUser = null;
  };
  
  export {
    ROLES,
    createUserWithProfile,
    getUserProfile,
    updateUserProfile,
    changeUserEmail,
    changeUserPassword,
    checkUserRole,
    isStaffUser,
    getStaffMembers,
    getUserCountByRole,
    initAuthListener,
    clearUserCache,
    currentUser
  };