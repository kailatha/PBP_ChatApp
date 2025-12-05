import {
  registerLocalUser as mmkvRegisterLocalUser,
  verifyLocalUser as mmkvVerifyLocalUser,
  saveLocalCurrentUser as mmkvSaveLocalCurrentUser,
  getLocalCurrentUser as mmkvGetLocalCurrentUser,
  clearLocalCurrentUser as mmkvClearLocalCurrentUser,
} from './mmkvStorage';

export type LocalUser = {
  username: string;
};

export async function register(username: string, password: string, email?: string) {
  // Basic validation
  if (!username || !password) throw new Error('Username dan password wajib diisi');
  // register in local store (store email if provided)
  mmkvRegisterLocalUser(username, password, email);
  // save current user
  mmkvSaveLocalCurrentUser(username);
  // Note: we intentionally do not save a separate display name; username is primary.
  return { username } as LocalUser;
}

export async function login(username: string, password: string) {
  if (!username || !password) throw new Error('Username dan password wajib diisi');
  const ok = mmkvVerifyLocalUser(username, password);
  if (!ok) throw new Error('Username atau password salah');
  mmkvSaveLocalCurrentUser(username);
  return { username } as LocalUser;
}

export async function signOut() {
  mmkvClearLocalCurrentUser();
}

export function getCurrentUser(): LocalUser | null {
  const u = mmkvGetLocalCurrentUser();
  return u ? { username: u } : null;
}

export default { register, login, signOut, getCurrentUser };