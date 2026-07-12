import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSeedData, sanitizeUser, sanitizeUsers } from '../shared/seedData.js';
import {
  assertValidPortalEmail,
  createUserAccount,
  ensureUserShape,
  updateUserPassword,
  verifyRecoveryAnswer,
} from '../shared/accountModel.js';
import { normalizeContent, normalizeSettings } from '../shared/systemContent.js';
import { applyStatusUpdate, buildApplicationRecord } from '../shared/applicationModel.js';
import { getGoogleAuthRuntime, verifyGoogleCredential } from './googleAuth.js';
import {
  getNotificationRuntimeConfig,
  notifyOnApplicationCreated,
  notifyOnApplicationUpdated,
  runRenewalReminderSweep,
  sendVerificationCodeEmail,
} from './notifications.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, 'data.json');
const VERIFICATION_CODE_TTL_MS = 10 * 60 * 1000;

let writeQueue = Promise.resolve();

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function getRuntimeConfig() {
  return {
    ...getGoogleAuthRuntime(),
    ...getNotificationRuntimeConfig(),
    useSingleOriginServer: true,
    storageMode: 'file',
  };
}

function normalizeNotificationLog(entries = []) {
  return Array.isArray(entries)
    ? entries
        .map((entry) => ({
          id: entry?.id || `notification-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          type: String(entry?.type || 'email').trim(),
          channel: String(entry?.channel || 'email').trim(),
          recipient: String(entry?.recipient || '').trim(),
          subject: String(entry?.subject || '').trim(),
          status: String(entry?.status || 'processed').trim(),
          message: String(entry?.message || '').trim(),
          provider: String(entry?.provider || '').trim(),
          applicationId: entry?.applicationId || null,
          queueNumber: String(entry?.queueNumber || '').trim(),
          businessName: String(entry?.businessName || '').trim(),
          metadata: entry?.metadata && typeof entry.metadata === 'object' ? entry.metadata : {},
          createdAt: entry?.createdAt || new Date().toISOString(),
        }))
        .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
        .slice(0, 250)
    : [];
}

function normalizeDataShape(data = {}) {
  const seed = createSeedData();

  return {
    users: Array.isArray(data.users) ? data.users.map((user) => ensureUserShape(user)) : seed.users,
    applications: Array.isArray(data.applications) ? data.applications : seed.applications,
    content: normalizeContent(data.content || seed.content),
    settings: normalizeSettings(data.settings || seed.settings),
    notificationLog: normalizeNotificationLog(data.notificationLog || seed.notificationLog),
    pendingRegistrations: Array.isArray(data.pendingRegistrations)
      ? data.pendingRegistrations.map((registration) => ({
          id: registration?.id || `pending-owner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          fullName: String(registration?.fullName || registration?.full_name || '').trim(),
          email: assertValidPortalEmail(registration?.email || ''),
          password: String(registration?.password || '').trim(),
          businessName: String(registration?.businessName || registration?.business_name || '').trim(),
          officeName: String(registration?.officeName || registration?.office_name || 'Business Owner Portal').trim(),
          recoveryAnswer: String(registration?.recoveryAnswer || registration?.recovery_answer || '').trim(),
          verificationCode: String(registration?.verificationCode || registration?.verification_code || '').trim(),
          verificationExpiresAt:
            registration?.verificationExpiresAt || registration?.verification_expires_at || new Date().toISOString(),
          createdAt: registration?.createdAt || registration?.created_at || new Date().toISOString(),
          updatedAt: registration?.updatedAt || registration?.updated_at || new Date().toISOString(),
        }))
      : [],
  };
}

async function ensureDataFile() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    const seed = normalizeDataShape(createSeedData());
    await fs.writeFile(DATA_FILE, JSON.stringify(seed, null, 2), 'utf8');
  }
}

async function readFileData() {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, 'utf8');
  const parsed = raw ? JSON.parse(raw) : {};
  const normalized = normalizeDataShape(parsed);

  if (JSON.stringify(parsed) !== JSON.stringify(normalized)) {
    await fs.writeFile(DATA_FILE, JSON.stringify(normalized, null, 2), 'utf8');
  }

  return normalized;
}

async function writeFileData(data) {
  const normalized = normalizeDataShape(data);
  writeQueue = writeQueue.then(() => fs.writeFile(DATA_FILE, JSON.stringify(normalized, null, 2), 'utf8'));
  await writeQueue;
  return normalized;
}

async function mutateData(mutator) {
  const current = await readFileData();
  const draft = clone(current);
  const result = await mutator(draft);
  const saved = await writeFileData(draft);
  return { saved, result };
}

function getUserByEmail(data, email) {
  const normalizedEmail = assertValidPortalEmail(email);
  return data.users.find((user) => user.email === normalizedEmail) || null;
}

function getPendingRegistrationByEmail(data, email) {
  const normalizedEmail = assertValidPortalEmail(email);
  return data.pendingRegistrations.find((registration) => registration.email === normalizedEmail) || null;
}

function buildPendingRegistration(payload, existing = null) {
  const baseUser = createUserAccount({
    ...payload,
    role: 'owner',
    officeName: 'Business Owner Portal',
    createdBy: 'Self-service registration',
    authProvider: payload?.authProvider || 'password',
  });

  const now = new Date();

  return {
    id: existing?.id || `pending-owner-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fullName: baseUser.name,
    email: baseUser.email,
    password: baseUser.password,
    businessName: baseUser.businessName,
    officeName: baseUser.officeName,
    recoveryAnswer: baseUser.recoveryAnswer,
    verificationCode: createVerificationCode(),
    verificationExpiresAt: new Date(now.getTime() + VERIFICATION_CODE_TTL_MS).toISOString(),
    createdAt: existing?.createdAt || existing?.created_at || now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

function assertPendingRegistration(registration) {
  if (!registration) {
    throw new Error('No pending sign-up was found for that Gmail address. Please register again.');
  }

  const expiresAt = new Date(registration.verificationExpiresAt || registration.verification_expires_at || 0);
  if (Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() < Date.now()) {
    throw new Error('The verification code has expired. Please request a new code.');
  }
}

async function issueVerificationCode(data, registration, purpose = 'signup') {
  const delivery = await sendVerificationCodeEmail(data, {
    email: registration.email,
    name: registration.fullName,
    code: registration.verificationCode,
    purpose,
  });

  return {
    email: registration.email,
    expiresAt: registration.verificationExpiresAt,
    delivery,
  };
}

function ensureDefaultUsers(data) {
  const seed = createSeedData();
  const requiredUsers = [
    { role: 'staff', email: 'staff@gmail.com' },
    { role: 'admin', email: 'admin@gmail.com' },
  ];

  let mutated = false;

  for (const requirement of requiredUsers) {
    const exists = data.users.some(
      (user) => user.role === requirement.role && user.email === requirement.email
    );

    if (!exists) {
      const seedUser = seed.users.find(
        (user) => user.role === requirement.role && user.email === requirement.email
      );
      if (seedUser) {
        data.users.push(seedUser);
        mutated = true;
      }
    }
  }

  return mutated;
}

export async function readData() {
  const data = await readFileData();
  if (ensureDefaultUsers(data)) {
    await writeFileData(data);
  }
  return data;
}

export async function writeData(data) {
  return writeFileData(data);
}

export async function getBootstrapData() {
  const data = await readData();
  return {
    users: sanitizeUsers(data.users),
    applications: data.applications,
    content: data.content,
    settings: data.settings,
    notificationLog: data.notificationLog,
    runtime: getRuntimeConfig(),
  };
}

export async function getUsers() {
  const data = await readData();
  return sanitizeUsers(data.users);
}

export async function getApplications() {
  const data = await readData();
  return data.applications;
}

export async function loginUser({ email = '', password = '' }) {
  const data = await readData();
  const normalizedEmail = assertValidPortalEmail(email);
  const normalizedPassword = String(password || '').trim();
  const user = getUserByEmail(data, normalizedEmail);

  if (!user) {
    const pendingRegistration = getPendingRegistrationByEmail(data, normalizedEmail);
    if (pendingRegistration) {
      throw new Error('Enter the 6-digit verification code sent to your Gmail to finish signing up.');
    }

    throw new Error('Invalid email or password.');
  }

  if (!user.password) {
    throw new Error('This account is linked to Google Sign-In. Please use the Google button.');
  }

  if (user.password !== normalizedPassword) {
    throw new Error('Invalid email or password.');
  }

  return sanitizeUser(user);
}

export async function loginWithGoogle({ credential = '', autoCreateOwner = true } = {}) {
  const data = await readData();
  const googleProfile = await verifyGoogleCredential(credential);
  const currentUser =
    data.users.find((user) => user.email === googleProfile.email) ||
    data.users.find((user) => user.googleSubject === googleProfile.subject) ||
    null;

  if (!currentUser) {
    if (!autoCreateOwner) {
      throw new Error('No BizPermit account is registered for that Gmail address yet.');
    }

    const createdUser = createUserAccount({
      name: googleProfile.fullName,
      email: googleProfile.email,
      password: '',
      role: 'owner',
      businessName: '',
      officeName: 'Business Owner Portal',
      recoveryAnswer: googleProfile.email.split('@')[0],
      createdBy: 'Google Sign-In',
      authProvider: 'google',
      googleSubject: googleProfile.subject,
      avatarUrl: googleProfile.picture,
    });

    await mutateData(async (draft) => {
      draft.users.push(createdUser);
      draft.pendingRegistrations = draft.pendingRegistrations.filter(
        (registration) => registration.email !== createdUser.email
      );
    });

    return sanitizeUser(createdUser);
  }

  const updatedUser = ensureUserShape({
    ...currentUser,
    googleSubject: googleProfile.subject,
    avatarUrl: googleProfile.picture || currentUser.avatarUrl,
    authProvider: currentUser.authProvider || 'google',
    updatedAt: new Date().toISOString(),
  });

  await mutateData(async (draft) => {
    const userIndex = draft.users.findIndex((user) => user.id === updatedUser.id);
    if (userIndex >= 0) {
      draft.users[userIndex] = updatedUser;
    }
    draft.pendingRegistrations = draft.pendingRegistrations.filter(
      (registration) => registration.email !== updatedUser.email
    );
  });

  return sanitizeUser(updatedUser);
}

export async function registerOwner(payload) {
  const data = await readData();
  const normalizedEmail = assertValidPortalEmail(payload?.email || '');
  const existingUser = getUserByEmail(data, normalizedEmail);

  if (existingUser) {
    throw new Error('That email address is already registered. Please sign in instead.');
  }

  const existingPending = getPendingRegistrationByEmail(data, normalizedEmail);
  const registration = buildPendingRegistration(payload, existingPending);
  const result = await issueVerificationCode(data, registration, 'signup');

  await mutateData(async (draft) => {
    const pendingIndex = draft.pendingRegistrations.findIndex(
      (item) => item.email === registration.email
    );

    if (pendingIndex >= 0) {
      draft.pendingRegistrations[pendingIndex] = registration;
    } else {
      draft.pendingRegistrations.push(registration);
    }

    draft.notificationLog = data.notificationLog;
  });

  return {
    requiresVerification: true,
    email: result.email,
    expiresAt: result.expiresAt,
    delivery: result.delivery,
    developmentCode: result.delivery.status === 'sent' ? '' : registration.verificationCode,
    message:
      result.delivery.status === 'sent'
        ? 'A 6-digit verification code was sent to your Gmail. Enter it to finish creating your account.'
        : `A verification code was generated, but the email could not be sent yet: ${result.delivery.reason}`,
  };
}

export async function verifyRegistrationCode({ email = '', code = '' }) {
  const data = await readData();
  const normalizedEmail = assertValidPortalEmail(email);
  const pending = getPendingRegistrationByEmail(data, normalizedEmail);

  assertPendingRegistration(pending);

  if (String(code || '').trim() !== String(pending.verificationCode || '').trim()) {
    throw new Error('The verification code is incorrect.');
  }

  const existingUser = getUserByEmail(data, normalizedEmail);
  if (existingUser) {
    throw new Error('That Gmail address is already registered. Please sign in instead.');
  }

  const user = createUserAccount({
    name: pending.fullName,
    email: pending.email,
    password: pending.password,
    role: 'owner',
    businessName: pending.businessName || '',
    officeName: pending.officeName || 'Business Owner Portal',
    recoveryAnswer: pending.recoveryAnswer,
    createdBy: 'Self-service registration',
    now: new Date(),
    authProvider: 'password',
  });

  await mutateData(async (draft) => {
    draft.users.push(user);
    draft.pendingRegistrations = draft.pendingRegistrations.filter(
      (registration) => registration.email !== normalizedEmail
    );
  });

  return {
    user: sanitizeUser(user),
    message: 'Verification successful. Your account is ready to use.',
  };
}

export async function resendRegistrationCode({ email = '' }) {
  const data = await readData();
  const normalizedEmail = assertValidPortalEmail(email);
  const existingUser = getUserByEmail(data, normalizedEmail);

  if (existingUser) {
    throw new Error('This Gmail address is already registered. Please sign in now.');
  }

  const pending = getPendingRegistrationByEmail(data, normalizedEmail);
  if (!pending) {
    throw new Error('No pending sign-up was found for that Gmail address. Please register again.');
  }

  const registration = {
    ...pending,
    verificationCode: createVerificationCode(),
    verificationExpiresAt: new Date(Date.now() + VERIFICATION_CODE_TTL_MS).toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const result = await issueVerificationCode(data, registration, 'signup');

  await mutateData(async (draft) => {
    const pendingIndex = draft.pendingRegistrations.findIndex(
      (item) => item.email === normalizedEmail
    );
    if (pendingIndex >= 0) {
      draft.pendingRegistrations[pendingIndex] = registration;
    }
    draft.notificationLog = data.notificationLog;
  });

  return {
    requiresVerification: true,
    email: result.email,
    expiresAt: result.expiresAt,
    delivery: result.delivery,
    developmentCode: result.delivery.status === 'sent' ? '' : registration.verificationCode,
    message:
      result.delivery.status === 'sent'
        ? 'A new 6-digit verification code was sent to your Gmail.'
        : `A new verification code was generated, but the email could not be sent yet: ${result.delivery.reason}`,
  };
}

export async function recoverPassword({ email = '', recoveryAnswer = '', newPassword = '' }) {
  const data = await readData();
  const normalizedEmail = assertValidPortalEmail(email);
  const userIndex = data.users.findIndex((user) => user.email === normalizedEmail);

  if (userIndex === -1) {
    throw new Error('No account found for that email address.');
  }

  if (!verifyRecoveryAnswer(data.users[userIndex], recoveryAnswer)) {
    throw new Error('Recovery answer did not match our records.');
  }

  const updatedUser = updateUserPassword(data.users[userIndex], newPassword);

  await mutateData(async (draft) => {
    const index = draft.users.findIndex((user) => user.id === updatedUser.id);
    if (index >= 0) {
      draft.users[index] = updatedUser;
    }
  });

  return {
    success: true,
    message: 'Password updated successfully. You can now sign in with your new password.',
  };
}

export async function createManagedUser(payload, currentUser) {
  const data = await readData();
  const normalizedEmail = assertValidPortalEmail(payload.email);
  const existingUser = getUserByEmail(data, normalizedEmail);
  if (existingUser) {
    throw new Error('That email address is already registered.');
  }

  const user = createUserAccount({
    ...payload,
    email: normalizedEmail,
    createdBy: currentUser?.name || currentUser?.email || 'Administrator',
    authProvider: payload?.authProvider || 'password',
  });

  await mutateData(async (draft) => {
    draft.users.push(user);
    draft.pendingRegistrations = draft.pendingRegistrations.filter(
      (registration) => registration.email !== normalizedEmail
    );
  });

  return sanitizeUser(user);
}

export async function updateManagedUser(userId, changes = {}, currentUser) {
  const data = await readData();
  const index = data.users.findIndex((user) => user.id === userId);

  if (index === -1) {
    throw new Error('User not found.');
  }

  const currentRecord = data.users[index];
  const nextEmail = changes.email ? assertValidPortalEmail(changes.email) : currentRecord.email;
  const conflictingUser = data.users.find((user) => user.email === nextEmail && user.id !== userId);
  if (conflictingUser) {
    throw new Error('That email address is already registered.');
  }

  const updatedUser = ensureUserShape({
    ...currentRecord,
    ...changes,
    email: nextEmail,
    updatedAt: new Date().toISOString(),
    updatedBy: currentUser?.name || currentUser?.email || 'Administrator',
  });

  const nextUser = changes.password ? updateUserPassword(updatedUser, changes.password) : updatedUser;

  await mutateData(async (draft) => {
    const draftIndex = draft.users.findIndex((user) => user.id === userId);
    if (draftIndex >= 0) {
      draft.users[draftIndex] = nextUser;
    }
  });

  return sanitizeUser(nextUser);
}

export async function createApplication({ payload, currentUser }) {
  const data = await readData();
  const persistedOwner =
    data.users.find((user) => user.id === currentUser?.id) ||
    data.users.find((user) => user.email === currentUser?.email) ||
    null;

  if (!persistedOwner?.id || !persistedOwner?.email) {
    throw new Error('Please sign in again before submitting a new application.');
  }

  const application = buildApplicationRecord({
    payload,
    currentUser: persistedOwner,
    existingApplications: data.applications,
  });

  await notifyOnApplicationCreated(data, application);

  await mutateData(async (draft) => {
    draft.applications = [application, ...draft.applications];
    draft.notificationLog = data.notificationLog;
  });

  return application;
}

export async function updateApplication(applicationId, { changes, currentUser }) {
  const data = await readData();
  const index = data.applications.findIndex((application) => application.id === applicationId);

  if (index === -1) {
    throw new Error('Application not found.');
  }

  const previousApplication = { ...data.applications[index] };
  const actorName = currentUser?.name || changes?.assignedStaffName || 'System';
  const updatedApplication = applyStatusUpdate({
    application: data.applications[index],
    changes,
    actorName,
  });

  await notifyOnApplicationUpdated(data, previousApplication, updatedApplication);

  await mutateData(async (draft) => {
    const draftIndex = draft.applications.findIndex((application) => application.id === applicationId);
    if (draftIndex >= 0) {
      draft.applications[draftIndex] = updatedApplication;
    }
    draft.notificationLog = data.notificationLog;
  });

  return updatedApplication;
}

export async function updateSystemContent(content) {
  const data = await readData();
  data.content = normalizeContent(content);
  await writeFileData(data);
  return data.content;
}

export async function updateSystemSettings(settingsChanges = {}) {
  const data = await readData();
  data.settings = normalizeSettings({ ...data.settings, ...settingsChanges });
  await writeFileData(data);
  return data.settings;
}

export async function resetData() {
  const seed = normalizeDataShape(createSeedData());
  await writeFileData(seed);
  return {
    users: sanitizeUsers(seed.users),
    applications: seed.applications,
    content: seed.content,
    settings: seed.settings,
    notificationLog: seed.notificationLog,
    runtime: getRuntimeConfig(),
  };
}

export async function runAutomaticReminderSweep() {
  const data = await readData();
  const processed = await runRenewalReminderSweep(data);

  if (processed > 0) {
    await writeFileData(data);
  }

  return processed;
}
