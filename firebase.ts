// Firebase initialization and helpers (Auth + optional Firestore + Storage).
// This file attempts to initialize the real Firebase SDK at runtime.
// Where optional native helpers are available (react-native persistence),
// they will be used. Where not available, we fall back to web SDK defaults.

import { initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut as firebaseSignOut, signInAnonymously as fbSignInAnonymously, onAuthStateChanged as fbOnAuthStateChanged, sendPasswordResetEmail as fbSendPasswordResetEmail } from 'firebase/auth';
import { getStorage, ref, uploadBytesResumable, getDownloadURL, uploadString } from 'firebase/storage';

// Load Firebase config from `android/app/google-services.json` (values copied earlier).
const firebaseConfig = {
  apiKey: "AIzaSyBXLmWRI90Ti-T62d-bnfqMPaZaFlxwEes",
  authDomain: "chatapp-a4dc5.firebaseapp.com",
  projectId: "chatapp-a4dc5",
  storageBucket: "chatapp-a4dc5.firebasestorage.app",
  messagingSenderId: "130323653670",
  appId: "1:130323653670:android:a9d25a172360830e8af2e7",
};

const app = initializeApp(firebaseConfig);

// Initialize Auth. Try to use react-native persistence helpers if available
// (they rely on @react-native-async-storage/async-storage). Fall back to getAuth(app).
export let auth: any;
try {
  // require at runtime so missing optional modules don't break bundling
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const rnAuth = require('firebase/auth/react-native');
  let AsyncStorage: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    AsyncStorage = require('@react-native-async-storage/async-storage');
  } catch (e) {
    AsyncStorage = null;
  }

  if (rnAuth && typeof rnAuth.initializeAuth === 'function' && rnAuth.getReactNativePersistence && AsyncStorage) {
    auth = rnAuth.initializeAuth(app, { persistence: rnAuth.getReactNativePersistence(AsyncStorage) });
  } else if (rnAuth && typeof rnAuth.initializeAuth === 'function') {
    auth = rnAuth.initializeAuth(app);
  } else {
    auth = getAuth(app);
  }
} catch (e) {
  // fallback
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { getAuth } = require('firebase/auth');
  auth = getAuth(app);
}

// Initialize Storage if available (web SDK). If storage init fails, keep null.
let storageService: any = null;
try {
  storageService = getStorage(app);
} catch (e) {
  storageService = null;
}

// Optional: if @react-native-firebase/storage is installed, provide a native upload helper
let nativeStorage: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const rnfs = require('@react-native-firebase/storage');
  if (rnfs && typeof rnfs === 'function') nativeStorage = rnfs();
} catch (e) {
  nativeStorage = null;
}

export async function uploadFileToStorage(localPath: string, storagePath: string) {
  // if native storage is available, use it (handles Android content:// URIs)
  if (nativeStorage) {
    try {
      const refNative = nativeStorage.ref(storagePath);
      // putFile supports local file paths and content URIs on Android
      await refNative.putFile(localPath);
      const url = await refNative.getDownloadURL();
      return url;
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('[firebase] uploadFileToStorage native error', e);
      throw e;
    }
  }

  // fallback: use web SDK upload by URI (existing helper)
  return uploadImageToStorage(localPath, storagePath);
}

// Firestore is optional — initialize at runtime if package is installed.
let firestoreService: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const fs = require('firebase/firestore');
  if (fs && typeof fs.getFirestore === 'function') firestoreService = fs.getFirestore(app);
} catch (e) {
  firestoreService = null;
}

// Helper: register a user in Firebase Auth (email/password)
export async function registerWithEmail(email: string, password: string) {
  if (!auth) throw new Error('Firebase auth not initialized');
  try {
    const res = await createUserWithEmailAndPassword(auth, email, password);
    return res;
  } catch (err: any) {
    // log helpful debug info, then rethrow for callers to handle
    // eslint-disable-next-line no-console
    console.error('[firebase] registerWithEmail error', err?.code || err?.message || err);
    throw err;
  }
}

export async function loginWithEmail(email: string, password: string) {
  if (!auth) throw new Error('Firebase auth not initialized');
  try {
    return await signInWithEmailAndPassword(auth, email, password);
  } catch (err: any) {
    // eslint-disable-next-line no-console
    console.error('[firebase] loginWithEmail error', err?.code || err?.message || err);
    throw err;
  }
}

export async function signOutUser() {
  if (!auth) return Promise.resolve();
  return await firebaseSignOut(auth);
}

// Upload helper: localUri -> upload to Firebase Storage (if available) -> download URL
export async function uploadImageToStorage(localUri: string, storagePath: string) {
  if (!storageService) return Promise.resolve(localUri);
  try {
    const response = await fetch(localUri);
    const blob = await response.blob();
    const storageRef = ref(storageService, storagePath);
    const uploadTask = await uploadBytesResumable(storageRef, blob as any);
    const url = await getDownloadURL(uploadTask.ref);
    return url;
  } catch (e) {
    throw e;
  }
}

// Upload image using base64 string (useful for Android content:// URIs)
export async function uploadBase64ToStorage(base64: string, storagePath: string) {
  if (!storageService) return Promise.resolve(base64);
  try {
    const storageRef = ref(storageService, storagePath);
    // uploadString supports 'base64' format
    const snap = await uploadString(storageRef, base64, 'base64');
    const url = await getDownloadURL(snap.ref);
    return url;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[firebase] uploadBase64ToStorage error', e);
    throw e;
  }
}

export const signInAnonymously = async () => {
  if (!auth) return Promise.reject(new Error('auth not initialized'));
  return fbSignInAnonymously(auth);
};

export async function sendPasswordReset(email: string) {
  if (!auth) throw new Error('Firebase auth not initialized');
  try {
    return await fbSendPasswordResetEmail(auth, email);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[firebase] sendPasswordReset error', e);
    throw e;
  }
}

export const onAuthStateChanged = (cb: any) => {
  if (!auth) return () => {};
  return fbOnAuthStateChanged(auth, cb);
};

// Firestore helpers: save username->email mapping and reverse lookup
export async function saveUsernameMapping(username: string, email: string) {
  if (!firestoreService) return Promise.resolve();
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const fs = require('firebase/firestore');
  const docRef = fs.doc(fs.collection(firestoreService, 'username_map'), username);
  return fs.setDoc(docRef, { email });
}

export async function getUsernameByEmailRemote(email: string) {
  if (!firestoreService) return null;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const fs = require('firebase/firestore');
  const col = fs.collection(firestoreService, 'username_map');
  const q = fs.query(col, fs.where('email', '==', email));
  const snap = await fs.getDocs(q);
  if (!snap || snap.size === 0) return null;
  const doc = snap.docs[0];
  return doc.id || null;
}

export async function getEmailByUsernameRemote(username: string) {
  if (!firestoreService) return null;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const fs = require('firebase/firestore');
  const docRef = fs.doc(fs.collection(firestoreService, 'username_map'), username);
  const snap = await fs.getDoc(docRef);
  if (!snap || !snap.exists()) return null;
  const data = snap.data();
  return data?.email ?? null;
}

const firebaseHelpers = {
  auth,
  registerWithEmail,
  loginWithEmail,
  signOutUser,
  uploadImageToStorage,
  uploadFileToStorage,
  uploadBase64ToStorage,
  signInAnonymously,
  onAuthStateChanged,
  saveUsernameMapping,
  getUsernameByEmailRemote,
  getEmailByUsernameRemote,
  sendPasswordReset,
};

export default firebaseHelpers;

// Debug: report initialization status so runtime imports can be diagnosed
try {
  // eslint-disable-next-line no-console
  console.debug('[firebase] initialized', {
    authPresent: !!auth,
    hasRegisterWithEmail: typeof registerWithEmail === 'function',
    hasLoginWithEmail: typeof loginWithEmail === 'function',
    helpersKeys: Object.keys(firebaseHelpers),
  });
} catch (e) {}

// CommonJS interop for environments using require()
/* eslint-disable @typescript-eslint/no-explicit-any */
try {
  // @ts-ignore
  const m: any = module;
  if (m && m.exports) {
    // attach default object
    m.exports = firebaseHelpers;
    // also attach named exports for consumers requiring functions directly
    try { m.exports.registerWithEmail = registerWithEmail; } catch (e) {}
    try { m.exports.loginWithEmail = loginWithEmail; } catch (e) {}
    try { m.exports.saveUsernameMapping = saveUsernameMapping; } catch (e) {}
    try { m.exports.auth = auth; } catch (e) {}
    try { m.exports.sendPasswordReset = sendPasswordReset; } catch (e) {}
    try { m.exports.uploadBase64ToStorage = uploadBase64ToStorage; } catch (e) {}
    try { m.exports.uploadFileToStorage = uploadFileToStorage; } catch (e) {}
  }
} catch (e) {
  // ignore
}
/* eslint-enable @typescript-eslint/no-explicit-any */
