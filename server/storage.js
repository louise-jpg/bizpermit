import pool from './db.js';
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

const VERIFICATION_CODE_TTL_MS = 10 * 60 * 1000;

function parseDatabaseDate(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'string') {
    const normalized = value.trim();

    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(normalized)) {
      const parsed = new Date(`${normalized.replace(' ', 'T')}Z`);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
      const parsed = new Date(`${normalized}T00:00:00Z`);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function createVerificationCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function parseJson(value, fallback) {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }

  if (typeof value === 'object') {
    return value;
  }

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function toIsoString(value) {
  const date = parseDatabaseDate(value);
  if (!date) return null;
  return date.toISOString();
}

function toIsoDateOnly(value) {
  if (!value) return null;

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const date = parseDatabaseDate(value);
  if (!date) return null;
  return date.toISOString().slice(0, 10);
}

function toDbDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function toDbDateOnly(value) {
  if (!value) return null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function mapUserRow(row = {}) {
  return ensureUserShape({
    id: row.id,
    name: row.full_name,
    email: row.email,
    password: row.password,
    role: row.role,
    businessName: row.business_name,
    officeName: row.office_name,
    recoveryAnswer: row.recovery_answer,
    authProvider: row.auth_provider,
    googleSubject: row.google_subject,
    avatarUrl: row.avatar_url,
    status: row.status,
    createdBy: row.created_by,
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
    passwordUpdatedAt: toIsoString(row.password_updated_at),
  });
}

function mapApplicationRow(row = {}) {
  return {
    id: row.id,
    queueNumber: row.queue_number,
    ownerId: row.owner_id,
    ownerEmail: row.owner_email,
    ownerName: row.owner_name,
    applicantName: row.applicant_name,
    businessName: row.business_name,
    tradeName: row.trade_name || '',
    applicationTypes: parseJson(row.application_types, []),
    transferTypes: parseJson(row.transfer_types, []),
    amendments: parseJson(row.amendments, []),
    modeOfPayment: row.mode_of_payment || '',
    status: row.status || 'Pending',
    statusRemarks: row.status_remarks || '',
    assignedStaffName: row.assigned_staff_name || '',
    scheduleDate: toIsoDateOnly(row.schedule_date),
    timeSlot: row.time_slot || '',
    dateOfApplication: toIsoDateOnly(row.date_of_application),
    expiryDate: toIsoDateOnly(row.expiry_date),
    approvedAt: toIsoString(row.approved_at),
    businessActivities: parseJson(row.business_activities, []),
    formData: parseJson(row.form_data, {}),
    timeline: parseJson(row.timeline, []),
    lastUpdatedBy: row.last_updated_by || '',
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapNotificationRow(row = {}) {
  return {
    id: row.id,
    type: row.type || 'email',
    channel: row.channel || 'email',
    recipient: row.recipient || '',
    subject: row.subject || '',
    status: row.status || 'processed',
    message: row.message || '',
    provider: row.provider || '',
    applicationId: row.application_id || null,
    queueNumber: row.queue_number || '',
    businessName: row.business_name || '',
    metadata: parseJson(row.metadata_json, {}),
    createdAt: toIsoString(row.created_at) || new Date().toISOString(),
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
  };
}

function getRuntimeConfig() {
  return {
    ...getGoogleAuthRuntime(),
    ...getNotificationRuntimeConfig(),
    useSingleOriginServer: true,
  };
}

async function queryRows(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getUserByEmail(email) {
  const normalizedEmail = assertValidPortalEmail(email);
  const rows = await queryRows('SELECT * FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
  return rows[0] ? mapUserRow(rows[0]) : null;
}

async function getPendingRegistrationByEmail(email) {
  const normalizedEmail = assertValidPortalEmail(email);
  const rows = await queryRows('SELECT * FROM pending_registrations WHERE email = ? LIMIT 1', [normalizedEmail]);
  return rows[0] || null;
}

async function getUsersRaw() {
  const rows = await queryRows('SELECT * FROM users ORDER BY created_at DESC, id DESC');
  return rows.map(mapUserRow);
}

async function getApplicationsRaw() {
  const rows = await queryRows(
    'SELECT * FROM applications ORDER BY updated_at DESC, created_at DESC, id DESC'
  );
  return rows.map(mapApplicationRow);
}

async function getContentRaw() {
  const rows = await queryRows('SELECT * FROM system_content WHERE id = 1 LIMIT 1');
  const row = rows[0];
  if (!row) {
    return normalizeContent({});
  }

  return normalizeContent({
    requirements: parseJson(row.requirements_json, {}),
    fees: parseJson(row.fees_json, {}),
  });
}

async function getSettingsRaw() {
  const rows = await queryRows('SELECT * FROM system_settings WHERE id = 1 LIMIT 1');
  const row = rows[0];
  if (!row) {
    return normalizeSettings({});
  }

  return normalizeSettings({
    staffActionReminder: row.staff_action_reminder || '',
    publicAnnouncement: row.public_announcement || '',
  });
}

async function getNotificationLogRaw() {
  const rows = await queryRows(
    'SELECT * FROM notification_logs ORDER BY created_at DESC, id DESC LIMIT 250'
  );
  return rows.map(mapNotificationRow);
}

async function upsertUser(connection, user) {
  const normalizedUser = ensureUserShape(user);

  await connection.query(
    `
      INSERT INTO users (
        id,
        full_name,
        email,
        password,
        role,
        business_name,
        office_name,
        recovery_answer,
        auth_provider,
        google_subject,
        avatar_url,
        status,
        created_by,
        created_at,
        updated_at,
        password_updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        full_name = VALUES(full_name),
        email = VALUES(email),
        password = VALUES(password),
        role = VALUES(role),
        business_name = VALUES(business_name),
        office_name = VALUES(office_name),
        recovery_answer = VALUES(recovery_answer),
        auth_provider = VALUES(auth_provider),
        google_subject = VALUES(google_subject),
        avatar_url = VALUES(avatar_url),
        status = VALUES(status),
        created_by = VALUES(created_by),
        created_at = VALUES(created_at),
        updated_at = VALUES(updated_at),
        password_updated_at = VALUES(password_updated_at)
    `,
    [
      normalizedUser.id,
      normalizedUser.name,
      normalizedUser.email,
      normalizedUser.password || '',
      normalizedUser.role,
      normalizedUser.businessName || '',
      normalizedUser.officeName || '',
      normalizedUser.recoveryAnswer,
      normalizedUser.authProvider || 'password',
      normalizedUser.googleSubject || null,
      normalizedUser.avatarUrl || '',
      normalizedUser.status || 'active',
      normalizedUser.createdBy || 'System',
      toDbDateTime(normalizedUser.createdAt) || toDbDateTime(new Date()),
      toDbDateTime(normalizedUser.updatedAt) || toDbDateTime(new Date()),
      toDbDateTime(normalizedUser.passwordUpdatedAt),
    ]
  );
}

async function upsertApplication(connection, application) {
  await connection.query(
    `
      INSERT INTO applications (
        id,
        queue_number,
        owner_id,
        owner_email,
        owner_name,
        applicant_name,
        business_name,
        trade_name,
        application_types,
        transfer_types,
        amendments,
        mode_of_payment,
        status,
        status_remarks,
        assigned_staff_name,
        schedule_date,
        time_slot,
        date_of_application,
        expiry_date,
        approved_at,
        business_activities,
        form_data,
        timeline,
        last_updated_by,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        queue_number = VALUES(queue_number),
        owner_id = VALUES(owner_id),
        owner_email = VALUES(owner_email),
        owner_name = VALUES(owner_name),
        applicant_name = VALUES(applicant_name),
        business_name = VALUES(business_name),
        trade_name = VALUES(trade_name),
        application_types = VALUES(application_types),
        transfer_types = VALUES(transfer_types),
        amendments = VALUES(amendments),
        mode_of_payment = VALUES(mode_of_payment),
        status = VALUES(status),
        status_remarks = VALUES(status_remarks),
        assigned_staff_name = VALUES(assigned_staff_name),
        schedule_date = VALUES(schedule_date),
        time_slot = VALUES(time_slot),
        date_of_application = VALUES(date_of_application),
        expiry_date = VALUES(expiry_date),
        approved_at = VALUES(approved_at),
        business_activities = VALUES(business_activities),
        form_data = VALUES(form_data),
        timeline = VALUES(timeline),
        last_updated_by = VALUES(last_updated_by),
        created_at = VALUES(created_at),
        updated_at = VALUES(updated_at)
    `,
    [
      application.id,
      application.queueNumber,
      application.ownerId,
      application.ownerEmail || '',
      application.ownerName || '',
      application.applicantName || '',
      application.businessName || '',
      application.tradeName || '',
      JSON.stringify(application.applicationTypes || []),
      JSON.stringify(application.transferTypes || []),
      JSON.stringify(application.amendments || []),
      application.modeOfPayment || '',
      application.status || 'Pending',
      application.statusRemarks || '',
      application.assignedStaffName || '',
      toDbDateOnly(application.scheduleDate),
      application.timeSlot || null,
      toDbDateOnly(application.dateOfApplication),
      toDbDateOnly(application.expiryDate),
      toDbDateTime(application.approvedAt),
      JSON.stringify(application.businessActivities || []),
      JSON.stringify(application.formData || {}),
      JSON.stringify(application.timeline || []),
      application.lastUpdatedBy || '',
      toDbDateTime(application.createdAt) || toDbDateTime(new Date()),
      toDbDateTime(application.updatedAt) || toDbDateTime(new Date()),
    ]
  );
}

async function upsertSystemContent(connection, content) {
  const normalized = normalizeContent(content);
  await connection.query(
    `
      INSERT INTO system_content (id, requirements_json, fees_json, updated_at)
      VALUES (1, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        requirements_json = VALUES(requirements_json),
        fees_json = VALUES(fees_json),
        updated_at = VALUES(updated_at)
    `,
    [
      JSON.stringify(normalized.requirements || {}),
      JSON.stringify(normalized.fees || {}),
      toDbDateTime(new Date()),
    ]
  );
}

async function upsertSystemSettings(connection, settings) {
  const normalized = normalizeSettings(settings);
  await connection.query(
    `
      INSERT INTO system_settings (id, staff_action_reminder, public_announcement, updated_at)
      VALUES (1, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        staff_action_reminder = VALUES(staff_action_reminder),
        public_announcement = VALUES(public_announcement),
        updated_at = VALUES(updated_at)
    `,
    [normalized.staffActionReminder || '', normalized.publicAnnouncement || '', toDbDateTime(new Date())]
  );
}

async function upsertNotificationLog(connection, entry) {
  const normalized = normalizeNotificationLog([entry])[0];
  if (!normalized) return;

  await connection.query(
    `
      INSERT INTO notification_logs (
        id,
        type,
        channel,
        recipient,
        subject,
        status,
        message,
        provider,
        application_id,
        queue_number,
        business_name,
        metadata_json,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        type = VALUES(type),
        channel = VALUES(channel),
        recipient = VALUES(recipient),
        subject = VALUES(subject),
        status = VALUES(status),
        message = VALUES(message),
        provider = VALUES(provider),
        application_id = VALUES(application_id),
        queue_number = VALUES(queue_number),
        business_name = VALUES(business_name),
        metadata_json = VALUES(metadata_json),
        created_at = VALUES(created_at)
    `,
    [
      normalized.id,
      normalized.type,
      normalized.channel,
      normalized.recipient,
      normalized.subject,
      normalized.status,
      normalized.message,
      normalized.provider,
      normalized.applicationId || null,
      normalized.queueNumber || '',
      normalized.businessName || '',
      JSON.stringify(normalized.metadata || {}),
      toDbDateTime(normalized.createdAt) || toDbDateTime(new Date()),
    ]
  );
}

async function savePendingRegistration(connection, registration) {
  await connection.query(
    `
      INSERT INTO pending_registrations (
        id,
        full_name,
        email,
        password,
        business_name,
        office_name,
        recovery_answer,
        verification_code,
        verification_expires_at,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        full_name = VALUES(full_name),
        email = VALUES(email),
        password = VALUES(password),
        business_name = VALUES(business_name),
        office_name = VALUES(office_name),
        recovery_answer = VALUES(recovery_answer),
        verification_code = VALUES(verification_code),
        verification_expires_at = VALUES(verification_expires_at),
        updated_at = VALUES(updated_at)
    `,
    [
      registration.id,
      registration.fullName,
      registration.email,
      registration.password,
      registration.businessName || '',
      registration.officeName || 'Business Owner Portal',
      registration.recoveryAnswer,
      registration.verificationCode,
      toDbDateTime(registration.verificationExpiresAt),
      toDbDateTime(registration.createdAt) || toDbDateTime(new Date()),
      toDbDateTime(registration.updatedAt) || toDbDateTime(new Date()),
    ]
  );
}

async function deletePendingRegistration(connection, email) {
  await connection.query('DELETE FROM pending_registrations WHERE email = ?', [email]);
}

async function replaceAllData(data) {
  const normalized = normalizeDataShape(data);

  await withTransaction(async (connection) => {
    await connection.query('SET FOREIGN_KEY_CHECKS = 0');
    await connection.query('DELETE FROM notification_logs');
    await connection.query('DELETE FROM applications');
    await connection.query('DELETE FROM users');
    await connection.query('DELETE FROM pending_registrations');
    await connection.query('DELETE FROM system_content');
    await connection.query('DELETE FROM system_settings');
    await connection.query('SET FOREIGN_KEY_CHECKS = 1');

    for (const user of normalized.users) {
      await upsertUser(connection, user);
    }

    for (const application of normalized.applications) {
      await upsertApplication(connection, application);
    }

    await upsertSystemContent(connection, normalized.content);
    await upsertSystemSettings(connection, normalized.settings);

    for (const entry of normalized.notificationLog) {
      await upsertNotificationLog(connection, entry);
    }
  });

  return normalized;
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
    createdAt: existing?.created_at || now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

function assertPendingRegistration(row) {
  if (!row) {
    throw new Error('No pending sign-up was found for that Gmail address. Please register again.');
  }

  const expiresAt = parseDatabaseDate(row.verification_expires_at);
  if (!expiresAt || expiresAt.getTime() < Date.now()) {
    throw new Error('The verification code has expired. Please request a new code.');
  }
}

async function issueVerificationCode(registration, purpose = 'signup') {
  const data = await readData();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    await savePendingRegistration(connection, registration);
    const delivery = await sendVerificationCodeEmail(data, {
      email: registration.email,
      name: registration.fullName,
      code: registration.verificationCode,
      purpose,
    });

    for (const entry of data.notificationLog || []) {
      await upsertNotificationLog(connection, entry);
    }

    await connection.commit();

    return {
      email: registration.email,
      expiresAt: registration.verificationExpiresAt,
      delivery,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function readData() {
  const [users, applications, content, settings, notificationLog] = await Promise.all([
    getUsersRaw(),
    getApplicationsRaw(),
    getContentRaw(),
    getSettingsRaw(),
    getNotificationLogRaw(),
  ]);

  return normalizeDataShape({ users, applications, content, settings, notificationLog });
}

export async function writeData(data) {
  return replaceAllData(data);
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
  const normalizedEmail = assertValidPortalEmail(email);
  const normalizedPassword = String(password || '').trim();
  const user = await getUserByEmail(normalizedEmail);

  if (!user) {
    const pendingRegistration = await getPendingRegistrationByEmail(normalizedEmail);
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
  const googleProfile = await verifyGoogleCredential(credential);
  const [byEmail] = await queryRows('SELECT * FROM users WHERE email = ? LIMIT 1', [googleProfile.email]);
  const [bySubject] = await queryRows('SELECT * FROM users WHERE google_subject = ? LIMIT 1', [googleProfile.subject]);
  const currentRow = byEmail || bySubject || null;

  if (!currentRow) {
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

    await withTransaction(async (connection) => {
      await upsertUser(connection, createdUser);
      await deletePendingRegistration(connection, createdUser.email);
    });

    return sanitizeUser(createdUser);
  }

  const user = ensureUserShape({
    ...mapUserRow(currentRow),
    googleSubject: googleProfile.subject,
    avatarUrl: googleProfile.picture || currentRow.avatar_url,
    authProvider: currentRow.auth_provider || 'google',
    updatedAt: new Date().toISOString(),
  });

  await withTransaction(async (connection) => {
    await upsertUser(connection, user);
    await deletePendingRegistration(connection, user.email);
  });

  return sanitizeUser(user);
}

export async function registerOwner(payload) {
  const normalizedEmail = assertValidPortalEmail(payload?.email || '');
  const existingUser = await getUserByEmail(normalizedEmail);

  if (existingUser) {
    throw new Error('That email address is already registered. Please sign in instead.');
  }

  const existingPending = await getPendingRegistrationByEmail(normalizedEmail);
  const registration = buildPendingRegistration(payload, existingPending);
  const result = await issueVerificationCode(registration, 'signup');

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
  const normalizedEmail = assertValidPortalEmail(email);
  const pending = await getPendingRegistrationByEmail(normalizedEmail);

  assertPendingRegistration(pending);

  if (String(code || '').trim() !== String(pending.verification_code || '').trim()) {
    throw new Error('The verification code is incorrect.');
  }

  const existingUser = await getUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new Error('That Gmail address is already registered. Please sign in instead.');
  }

  const user = createUserAccount({
    name: pending.full_name,
    email: pending.email,
    password: pending.password,
    role: 'owner',
    businessName: pending.business_name || '',
    officeName: pending.office_name || 'Business Owner Portal',
    recoveryAnswer: pending.recovery_answer,
    createdBy: 'Self-service registration',
    now: new Date(),
    authProvider: 'password',
  });

  await withTransaction(async (connection) => {
    await upsertUser(connection, user);
    await deletePendingRegistration(connection, normalizedEmail);
  });

  return {
    user: sanitizeUser(user),
    message: 'Verification successful. Your account is ready to use.',
  };
}

export async function resendRegistrationCode({ email = '' }) {
  const normalizedEmail = assertValidPortalEmail(email);
  const existingUser = await getUserByEmail(normalizedEmail);

  if (existingUser) {
    throw new Error('This Gmail address is already registered. Please sign in now.');
  }

  const pending = await getPendingRegistrationByEmail(normalizedEmail);
  if (!pending) {
    throw new Error('No pending sign-up was found for that Gmail address. Please register again.');
  }

  const registration = {
    id: pending.id,
    fullName: pending.full_name,
    email: pending.email,
    password: pending.password,
    businessName: pending.business_name || '',
    officeName: pending.office_name || 'Business Owner Portal',
    recoveryAnswer: pending.recovery_answer,
    verificationCode: createVerificationCode(),
    verificationExpiresAt: new Date(Date.now() + VERIFICATION_CODE_TTL_MS).toISOString(),
    createdAt: toIsoString(pending.created_at) || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const result = await issueVerificationCode(registration, 'signup');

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

export async function recoverPassword({
  email = '',
  recoveryAnswer = '',
  newPassword = '',
}) {
  const normalizedEmail = assertValidPortalEmail(email);
  const rows = await queryRows('SELECT * FROM users WHERE email = ? LIMIT 1', [normalizedEmail]);
  if (!rows[0]) {
    throw new Error('No account found for that email address.');
  }

  const currentUser = mapUserRow(rows[0]);
  if (!verifyRecoveryAnswer(currentUser, recoveryAnswer)) {
    throw new Error('Recovery answer did not match our records.');
  }

  const updatedUser = updateUserPassword(currentUser, newPassword);
  await withTransaction(async (connection) => {
    await upsertUser(connection, updatedUser);
  });

  return {
    success: true,
    message: 'Password updated successfully. You can now sign in with your new password.',
  };
}

export async function createManagedUser(payload, currentUser) {
  const normalizedEmail = assertValidPortalEmail(payload.email);
  const existingUser = await getUserByEmail(normalizedEmail);
  if (existingUser) {
    throw new Error('That email address is already registered.');
  }

  const user = createUserAccount({
    ...payload,
    email: normalizedEmail,
    createdBy: currentUser?.name || currentUser?.email || 'Administrator',
    authProvider: payload?.authProvider || 'password',
  });

  await withTransaction(async (connection) => {
    await upsertUser(connection, user);
    await deletePendingRegistration(connection, normalizedEmail);
  });

  return sanitizeUser(user);
}

export async function updateManagedUser(userId, changes = {}, currentUser) {
  const rows = await queryRows('SELECT * FROM users WHERE id = ? LIMIT 1', [userId]);
  if (!rows[0]) {
    throw new Error('User not found.');
  }

  const currentRecord = mapUserRow(rows[0]);
  const nextEmail = changes.email ? assertValidPortalEmail(changes.email) : currentRecord.email;
  const conflictingUser = await getUserByEmail(nextEmail);
  if (conflictingUser && conflictingUser.id !== userId) {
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

  await withTransaction(async (connection) => {
    await upsertUser(connection, nextUser);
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

  const notificationCountBefore = Array.isArray(data.notificationLog)
    ? data.notificationLog.length
    : 0;

  await notifyOnApplicationCreated(data, application);

  const newNotificationEntries = (data.notificationLog || []).slice(
    0,
    Math.max(0, (data.notificationLog || []).length - notificationCountBefore)
  );

  await withTransaction(async (connection) => {
    await upsertApplication(connection, application);

    for (const entry of newNotificationEntries) {
      await upsertNotificationLog(connection, entry);
    }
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

  const notificationCountBefore = Array.isArray(data.notificationLog)
    ? data.notificationLog.length
    : 0;

  await notifyOnApplicationUpdated(data, previousApplication, updatedApplication);

  const newNotificationEntries = (data.notificationLog || []).slice(
    0,
    Math.max(0, (data.notificationLog || []).length - notificationCountBefore)
  );

  await withTransaction(async (connection) => {
    await upsertApplication(connection, updatedApplication);

    for (const entry of newNotificationEntries) {
      await upsertNotificationLog(connection, entry);
    }
  });

  return updatedApplication;
}

export async function updateSystemContent(content) {
  const data = await readData();
  data.content = normalizeContent(content);
  await writeData(data);
  return data.content;
}

export async function updateSystemSettings(settingsChanges = {}) {
  const data = await readData();
  data.settings = normalizeSettings({ ...data.settings, ...settingsChanges });
  await writeData(data);
  return data.settings;
}

export async function resetData() {
  const seed = createSeedData();
  await writeData(seed);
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
    await writeData(data);
  }

  return processed;
}
