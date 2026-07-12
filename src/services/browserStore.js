import { createSeedData, sanitizeUser, sanitizeUsers } from '../../shared/seedData.js';
import {
  assertValidPortalEmail,
  createUserAccount,
  ensureUserShape,
  updateUserPassword,
  verifyRecoveryAnswer,
} from '../../shared/accountModel.js';
import { normalizeContent, normalizeSettings } from '../../shared/systemContent.js';
import { applyStatusUpdate, buildApplicationRecord } from '../../shared/applicationModel.js';

const STORAGE_KEY = 'bizpermit-tracker-browser-store-v1';

function readStore() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function writeStore(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  return data;
}

function normalizeNotificationLog(entries = []) {
  return Array.isArray(entries) ? entries.slice(0, 250) : [];
}

function getBrowserRuntime() {
  return {
    googleAuthEnabled: false,
    googleClientId: '',
    emailAutomationEnabled: false,
    emailProvider: 'not-configured',
    emailSender: '',
    useSingleOriginServer: false,
    cloudflaredReady: false,
  };
}

function normalizeStoreShape(data = {}) {
  const seed = createSeedData();

  return {
    users: Array.isArray(data.users) ? data.users.map((user) => ensureUserShape(user)) : seed.users,
    applications: Array.isArray(data.applications) ? data.applications : seed.applications,
    content: normalizeContent(data.content || seed.content),
    settings: normalizeSettings(data.settings || seed.settings),
    notificationLog: normalizeNotificationLog(data.notificationLog || seed.notificationLog),
  };
}

function ensureStore() {
  const existing = readStore();
  if (existing) {
    const normalized = normalizeStoreShape(existing);
    writeStore(normalized);
    return normalized;
  }

  const seed = createSeedData();
  writeStore(seed);
  return seed;
}

function assertEmailAvailable(users, email, excludeUserId = null) {
  const normalizedEmail = assertValidPortalEmail(email);
  const duplicate = users.find(
    (user) => user.email === normalizedEmail && user.id !== excludeUserId
  );

  if (duplicate) {
    throw new Error('That email address is already registered.');
  }
}

export function getBrowserBootstrapData() {
  const data = ensureStore();
  return {
    users: sanitizeUsers(data.users),
    applications: data.applications,
    content: data.content,
    settings: data.settings,
    notificationLog: data.notificationLog,
    runtime: getBrowserRuntime(),
    mode: 'browser',
  };
}

export function loginInBrowser({ email = '', password = '' }) {
  const data = ensureStore();
  const normalizedEmail = assertValidPortalEmail(email);
  const user = data.users.find((item) => item.email === normalizedEmail);

  if (!user) {
    throw new Error('Invalid email or password.');
  }

  if (!user.password) {
    throw new Error('This account is linked to Google Sign-In. Start the shared server to use Google login.');
  }

  if (user.password !== String(password || '').trim()) {
    throw new Error('Invalid email or password.');
  }

  return { user: sanitizeUser(user), mode: 'browser' };
}

export function registerOwnerInBrowser(payload) {
  const data = ensureStore();
  assertEmailAvailable(data.users, payload.email);

  const user = createUserAccount({
    ...payload,
    role: 'owner',
    officeName: 'Business Owner Portal',
    createdBy: 'Self-service registration',
  });

  data.users = [...data.users, user];
  writeStore(data);

  return { user: sanitizeUser(user), mode: 'browser' };
}

export function recoverPasswordInBrowser({
  email = '',
  recoveryAnswer = '',
  newPassword = '',
}) {
  const data = ensureStore();
  const normalizedEmail = assertValidPortalEmail(email);
  const userIndex = data.users.findIndex((user) => user.email === normalizedEmail);

  if (userIndex === -1) {
    throw new Error('No account found for that email address.');
  }

  if (!verifyRecoveryAnswer(data.users[userIndex], recoveryAnswer)) {
    throw new Error('Recovery answer did not match our records.');
  }

  data.users[userIndex] = updateUserPassword(data.users[userIndex], newPassword);
  writeStore(data);

  return {
    success: true,
    message: 'Password updated successfully. You can now sign in with your new password.',
  };
}

export function createBrowserUser(payload, currentUser) {
  const data = ensureStore();
  assertEmailAvailable(data.users, payload.email);

  const user = createUserAccount({
    ...payload,
    createdBy: currentUser?.name || currentUser?.email || 'Administrator',
  });

  data.users = [...data.users, user];
  writeStore(data);
  return sanitizeUser(user);
}

export function updateBrowserUser(userId, changes = {}, currentUser) {
  const data = ensureStore();
  const index = data.users.findIndex((user) => user.id === userId);

  if (index === -1) {
    throw new Error('User not found.');
  }

  const currentRecord = data.users[index];
  const nextEmail = changes.email ? assertValidPortalEmail(changes.email) : currentRecord.email;
  assertEmailAvailable(data.users, nextEmail, userId);

  const updatedUser = ensureUserShape({
    ...currentRecord,
    ...changes,
    email: nextEmail,
    updatedAt: new Date().toISOString(),
    updatedBy: currentUser?.name || currentUser?.email || 'Administrator',
  });

  const nextUser = changes.password
    ? updateUserPassword(updatedUser, changes.password)
    : updatedUser;

  data.users[index] = nextUser;
  writeStore(data);

  return sanitizeUser(nextUser);
}

export function createBrowserApplication(payload, currentUser) {
  const data = ensureStore();
  const application = buildApplicationRecord({
    payload,
    currentUser,
    existingApplications: data.applications,
  });

  data.applications = [application, ...data.applications];
  writeStore(data);
  return application;
}

export function updateBrowserApplication(applicationId, changes, currentUser) {
  const data = ensureStore();
  const index = data.applications.findIndex((application) => application.id === applicationId);

  if (index === -1) {
    throw new Error('Application not found.');
  }

  const actorName = currentUser?.name || changes?.assignedStaffName || 'System';
  const updatedApplication = applyStatusUpdate({
    application: data.applications[index],
    changes,
    actorName,
  });

  data.applications[index] = updatedApplication;
  writeStore(data);
  return updatedApplication;
}

export function updateBrowserContent(content) {
  const data = ensureStore();
  data.content = normalizeContent(content);
  writeStore(data);
  return data.content;
}

export function updateBrowserSettings(settingsChanges = {}) {
  const data = ensureStore();
  data.settings = normalizeSettings({ ...data.settings, ...settingsChanges });
  writeStore(data);
  return data.settings;
}

export function resetBrowserStore() {
  const seed = createSeedData();
  writeStore(seed);
  return {
    users: sanitizeUsers(seed.users),
    applications: seed.applications,
    content: seed.content,
    settings: seed.settings,
    notificationLog: seed.notificationLog,
    runtime: getBrowserRuntime(),
    mode: 'browser',
  };
}
