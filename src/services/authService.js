import { apiPost } from './httpClient';

const SESSION_KEY = 'bizpermit-tracker-session-v3';
const LEGACY_SESSION_KEYS = ['bizpermit-tracker-session-v1', 'bizpermit-tracker-session-v2'];

function clearLegacySessions() {
  if (typeof window === 'undefined') {
    return;
  }

  LEGACY_SESSION_KEYS.forEach((key) => {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  });

  window.localStorage.removeItem(SESSION_KEY);
}

export function getSavedSession() {
  if (typeof window === 'undefined') {
    return null;
  }

  clearLegacySessions();

  const raw = window.sessionStorage.getItem(SESSION_KEY);

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch {
    window.sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(user) {
  if (typeof window === 'undefined') {
    return;
  }

  clearLegacySessions();
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearSession() {
  if (typeof window === 'undefined') {
    return;
  }

  clearLegacySessions();
  window.sessionStorage.removeItem(SESSION_KEY);
}

export async function login(credentials) {
  const response = await apiPost('/login', credentials);
  saveSession(response.user);
  return { user: response.user, mode: 'api' };
}

export async function loginWithGoogleCredential(credential) {
  const response = await apiPost('/google-login', { credential });
  saveSession(response.user);
  return { user: response.user, mode: 'api' };
}

export async function registerOwnerAccount(payload) {
  return await apiPost('/register', payload);
}

export async function verifyRegistrationCode(payload) {
  const response = await apiPost('/verify-code', payload);
  saveSession(response.user);
  return response;
}

export async function resendRegistrationCode(payload) {
  return await apiPost('/resend-code', payload);
}

export async function recoverPassword(payload) {
  return await apiPost('/password-recovery', payload);
}

export function logout() {
  clearSession();
}
