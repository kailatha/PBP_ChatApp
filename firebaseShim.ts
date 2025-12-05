// Offline-only firebase shim (single-source).
// This module intentionally contains NO Firebase SDK usage.

export const auth: null = null;

export async function registerWithEmail(_email: string, _password: string) {
  return Promise.reject(new Error('Firebase disabled in this build (registerWithEmail)'));
}

export async function loginWithEmail(_email: string, _password: string) {
  return Promise.reject(new Error('Firebase disabled in this build (loginWithEmail)'));
}

export async function signOutUser() {
  return Promise.resolve();
}

export async function uploadImageToStorage(localUri: string, _storagePath: string) {
  return Promise.resolve(localUri);
}

export const signInAnonymously = async () => Promise.reject(new Error('Firebase disabled'));
export const onAuthStateChanged = (_: any, __: any) => undefined;

export async function saveUsernameMapping(_username: string, _email: string) {
  return Promise.resolve();
}

export async function getUsernameByEmailRemote(_email: string) {
  return Promise.resolve(null);
}

export async function getEmailByUsernameRemote(_username: string) {
  return Promise.resolve(null);
}

const firebaseHelpers = {
  auth,
  registerWithEmail,
  loginWithEmail,
  signOutUser,
  uploadImageToStorage,
  signInAnonymously,
  onAuthStateChanged,
  saveUsernameMapping,
  getUsernameByEmailRemote,
  getEmailByUsernameRemote,
};

export default firebaseHelpers;
