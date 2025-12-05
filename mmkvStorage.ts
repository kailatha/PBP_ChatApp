// Safely require react-native-mmkv and support different module shapes.
// If MMKV isn't available at runtime (e.g. native module not linked yet),
// provide a simple in-memory fallback so the app doesn't crash during development.
// eslint-disable-next-line @typescript-eslint/no-var-requires
let rnMMKV: any;
try {
  rnMMKV = require('react-native-mmkv');
} catch (e) {
  rnMMKV = null;
}

const MMKVClass: any = rnMMKV?.MMKV ?? rnMMKV ?? null;

let storage: any;
if (MMKVClass) {
  try {
    storage = new MMKVClass({ id: 'chatapp_storage' });
  } catch (e) {
    storage = null;
  }
}

if (!storage) {
  // If MMKV isn't available, use AsyncStorage as a persistent fallback
  // Keep a synchronous in-memory cache so existing sync API works.
  const mem: Record<string, string> = {};
  let AsyncStorage: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    AsyncStorage = require('@react-native-async-storage/async-storage').default;
  } catch (e) {
    AsyncStorage = null;
  }

  // initialize cache from AsyncStorage (async) — fire-and-forget
  (async () => {
    try {
      if (!AsyncStorage) return;
      const keys = ['user_credentials', 'cached_messages', 'local_users', 'local_current_user'];
      for (const k of keys) {
        const v = await AsyncStorage.getItem(k);
        if (v != null) mem[k] = v;
      }
    } catch (e) {
      // ignore
    }
  })();

  storage = {
    set: (key: string, value: string) => {
      mem[key] = value;
      try {
        if (AsyncStorage) AsyncStorage.setItem(key, value).catch(() => {});
      } catch (e) {}
    },
    getString: (key: string) => {
      return Object.prototype.hasOwnProperty.call(mem, key) ? mem[key] : undefined;
    },
    delete: (key: string) => {
      delete mem[key];
      try {
        if (AsyncStorage) AsyncStorage.removeItem(key).catch(() => {});
      } catch (e) {}
    },
  } as any;
}

export const KEYS = {
  USER: 'user_credentials',
  MESSAGES: 'cached_messages',
  // local auth user store (username -> password)
  LOCAL_USERS: 'local_users',
  LOCAL_CURRENT: 'local_current_user',
};

export function saveUserCredentials(email: string, password: string) {
  // WARNING: storing plaintext password is insecure. This is for demo/dev only.
  storage.set(KEYS.USER, JSON.stringify({ email, password }));
}

export function getUserCredentials(): { email: string; password: string } | null {
  const s = storage.getString(KEYS.USER);
  return s ? JSON.parse(s) : null;
}

export function clearUserCredentials() {
  storage.delete(KEYS.USER);
}

// Local (offline) username-password store. This is intentionally simple for
// classroom/demo use. DO NOT use plaintext passwords in production.
export function registerLocalUser(username: string, password: string, email?: string) {
  const s = storage.getString(KEYS.LOCAL_USERS);
  const users: Record<string, { password: string; email?: string }> = s ? JSON.parse(s) : {};
  if (users[username]) throw new Error('Username sudah terdaftar');
  users[username] = { password, email };
  storage.set(KEYS.LOCAL_USERS, JSON.stringify(users));
}

export function verifyLocalUser(username: string, password: string) {
  const s = storage.getString(KEYS.LOCAL_USERS);
  const users: Record<string, { password: string; email?: string }> = s ? JSON.parse(s) : {};
  return !!(users[username] && users[username].password === password);
}

export function getEmailForLocalUser(username: string): string | null {
  const s = storage.getString(KEYS.LOCAL_USERS);
  const users: Record<string, { password: string; email?: string }> = s ? JSON.parse(s) : {};
  return users[username]?.email ?? null;
}

export function getUsernameByEmail(email: string): string | null {
  if (!email) return null;
  const s = storage.getString(KEYS.LOCAL_USERS);
  const users: Record<string, { password: string; email?: string }> = s ? JSON.parse(s) : {};
  for (const [username, info] of Object.entries(users)) {
    if (info?.email && info.email.toLowerCase() === email.toLowerCase()) return username;
  }
  return null;
}

export function saveLocalCurrentUser(username: string) {
  storage.set(KEYS.LOCAL_CURRENT, username);
}

export function getLocalCurrentUser(): string | null {
  const s = storage.getString(KEYS.LOCAL_CURRENT);
  return s ?? null;
}

export function clearLocalCurrentUser() {
  storage.delete(KEYS.LOCAL_CURRENT);
}

export function saveCachedMessages(messages: any[]) {
  try {
    storage.set(KEYS.MESSAGES, JSON.stringify(messages));
  } catch (e) {
    // ignore
  }
}

export function getCachedMessages(): any[] {
  const s = storage.getString(KEYS.MESSAGES);
  return s ? JSON.parse(s) : [];
}

export default storage;
