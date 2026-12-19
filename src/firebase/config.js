// DALENZIA FEST 2K26 - Official Firebase Configuration & Services
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "firebase/firestore";
import { getAuth, setPersistence, browserLocalPersistence, browserSessionPersistence } from "firebase/auth";
import { getStorage } from "firebase/storage";

const env =
  typeof import.meta !== "undefined" && import.meta.env
    ? import.meta.env
    : typeof process !== "undefined" && process.env
    ? process.env
    : {};

// Web app's Firebase configuration (reads VITE_FIREBASE_* env vars with dalenziafest production defaults)
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyAB-702hxNCXvCLLmeZHfbt1j31_zbKaz0",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "dalenziafest.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "dalenziafest",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "dalenziafest.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "2710565679",
  appId: env.VITE_FIREBASE_APP_ID || "1:2710565679:web:c3ca9a6b2c7af6b9d9a7da",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-ZY2GS9XXTD"
};

// Initialize Firebase (guarding against multiple initializations in HMR / dev mode)
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Firebase Services with multi-tab IndexedDB offline persistence in browsers
function createFirestoreInstance(firebaseApp) {
  if (typeof window !== "undefined" && typeof window.indexedDB !== "undefined") {
    try {
      return initializeFirestore(firebaseApp, {
        ignoreUndefinedProperties: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });
    } catch {
      return getFirestore(firebaseApp);
    }
  }
  try {
    return initializeFirestore(firebaseApp, { ignoreUndefinedProperties: true });
  } catch {
    return getFirestore(firebaseApp);
  }
}

export const auth = getAuth(app);
export const db = createFirestoreInstance(app);
export const storage = getStorage(app);

// Configure session persistence cleanly in browser environments
if (typeof window !== "undefined" && auth) {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    setPersistence(auth, browserSessionPersistence).catch(() => {});
  });
}

// Analytics (safely initialized only in supported browser environments when measurementId is configured)
export let analytics = null;
if (typeof window !== "undefined" && firebaseConfig.measurementId) {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics unavailable in local/offline or ad-blocked modes
    });
}

export default app;
