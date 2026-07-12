function createId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
const UPPERCASE_REGEX = /[A-Z]/;
const LOWERCASE_REGEX = /[a-z]/;
const NUMBER_REGEX = /\d/;
const SYMBOL_REGEX = /[^A-Za-z0-9]/;

export const PASSWORD_REQUIREMENTS_TEXT =
  'Password must be at least 8 characters and include one uppercase letter, one lowercase letter, one number, and one symbol.';

export function normalizeEmail(email = '') {
  return String(email).trim().toLowerCase();
}

export function isValidGmailAddress(email = '') {
  return GMAIL_REGEX.test(normalizeEmail(email));
}

export function assertValidPortalEmail(email = '') {
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    throw new Error('Gmail address is required.');
  }

  if (!isValidGmailAddress(normalizedEmail)) {
    throw new Error('Use a valid Gmail address ending in @gmail.com.');
  }

  return normalizedEmail;
}

export function normalizeRecoveryAnswer(answer = '') {
  return String(answer).trim().toLowerCase();
}

export function getDefaultOfficeName(role = 'owner') {
  if (role === 'admin') return 'Municipal ICT Administration';
  if (role === 'staff') return 'Business Permit and Licensing Office';
  return 'Business Owner Portal';
}

export function sanitizeUser(user = {}) {
  const {
    password: _password,
    recoveryAnswer: _recoveryAnswer,
    pendingVerificationCode: _pendingVerificationCode,
    pendingVerificationExpiresAt: _pendingVerificationExpiresAt,
    pendingVerificationPurpose: _pendingVerificationPurpose,
    ...safeUser
  } = user;

  return safeUser;
}

export function sanitizeUsers(users = []) {
  return users.map((user) => sanitizeUser(user));
}

export function validatePasswordStrength(password = '') {
  const normalizedPassword = String(password).trim();

  if (!normalizedPassword || normalizedPassword.length < 8) {
    return PASSWORD_REQUIREMENTS_TEXT;
  }

  if (!UPPERCASE_REGEX.test(normalizedPassword)) {
    return PASSWORD_REQUIREMENTS_TEXT;
  }

  if (!LOWERCASE_REGEX.test(normalizedPassword)) {
    return PASSWORD_REQUIREMENTS_TEXT;
  }

  if (!NUMBER_REGEX.test(normalizedPassword)) {
    return PASSWORD_REQUIREMENTS_TEXT;
  }

  if (!SYMBOL_REGEX.test(normalizedPassword)) {
    return PASSWORD_REQUIREMENTS_TEXT;
  }

  return '';
}

export function assertValidPassword(password = '') {
  const validationMessage = validatePasswordStrength(password);

  if (validationMessage) {
    throw new Error(validationMessage);
  }

  return String(password).trim();
}

export function ensureUserShape(user = {}) {
  const role = user.role || 'owner';
  const normalizedEmail = normalizeEmail(user.email);
  const fallbackName = normalizedEmail || user.businessName || 'User';
  const normalizedAuthProvider =
    user.authProvider || (String(user.password || '').trim() ? 'password' : 'google');

  return {
    id: user.id || createId(`user-${role}`),
    name: String(user.name || user.fullName || fallbackName).trim(),
    email: normalizedEmail,
    password: String(user.password || '').trim(),
    role,
    businessName:
      role === 'owner'
        ? String(user.businessName || user.business_name || '').trim()
        : String(user.businessName || '').trim(),
    officeName: String(
      user.officeName || user.office_name || getDefaultOfficeName(role)
    ).trim(),
    recoveryAnswer:
      normalizeRecoveryAnswer(user.recoveryAnswer) ||
      normalizeRecoveryAnswer(user.email?.split('@')[0] || role),
    authProvider: normalizedAuthProvider,
    googleSubject: user.googleSubject || user.google_subject || null,
    avatarUrl: user.avatarUrl || user.avatar_url || '',
    createdAt: user.createdAt || user.created_at || new Date().toISOString(),
    updatedAt: user.updatedAt || user.updated_at || new Date().toISOString(),
    passwordUpdatedAt:
      user.passwordUpdatedAt || user.password_updated_at || null,
    createdBy: user.createdBy || user.created_by || 'System',
    status: user.status || 'active',
    pendingVerificationCode: user.pendingVerificationCode || user.pending_verification_code || null,
    pendingVerificationExpiresAt:
      user.pendingVerificationExpiresAt || user.pending_verification_expires_at || null,
    pendingVerificationPurpose:
      user.pendingVerificationPurpose || user.pending_verification_purpose || null,
  };
}

export function createUserAccount({
  name = '',
  email = '',
  password = '',
  role = 'owner',
  businessName = '',
  officeName = '',
  recoveryAnswer = '',
  createdBy = 'Self-service registration',
  now = new Date(),
  authProvider = 'password',
  googleSubject = null,
  avatarUrl = '',
}) {
  const normalizedEmail = assertValidPortalEmail(email);
  const normalizedName = String(name).trim();
  const normalizedRole = role || 'owner';
  const normalizedBusinessName = String(businessName).trim();
  const normalizedRecoveryAnswer = normalizeRecoveryAnswer(
    recoveryAnswer || normalizedEmail.split('@')[0] || normalizedRole
  );
  const normalizedProvider = authProvider || 'password';

  if (!normalizedName) {
    throw new Error('Full name is required.');
  }

  if (!normalizedRecoveryAnswer) {
    throw new Error('Recovery answer is required.');
  }

  const timestamp = new Date(now).toISOString();
  const normalizedPassword =
    normalizedProvider === 'google' && !String(password).trim()
      ? ''
      : assertValidPassword(password);

  return {
    id: createId(`user-${normalizedRole}`),
    name: normalizedName,
    email: normalizedEmail,
    password: normalizedPassword,
    role: normalizedRole,
    businessName: normalizedRole === 'owner' ? normalizedBusinessName : '',
    officeName: String(officeName).trim() || getDefaultOfficeName(normalizedRole),
    recoveryAnswer: normalizedRecoveryAnswer,
    authProvider: normalizedProvider,
    googleSubject: googleSubject || null,
    avatarUrl: String(avatarUrl || '').trim(),
    createdAt: timestamp,
    updatedAt: timestamp,
    passwordUpdatedAt: normalizedPassword ? timestamp : null,
    createdBy,
    status: 'active',
    pendingVerificationCode: null,
    pendingVerificationExpiresAt: null,
    pendingVerificationPurpose: null,
  };
}

export function verifyRecoveryAnswer(user, recoveryAnswer) {
  return (
    normalizeRecoveryAnswer(user?.recoveryAnswer) ===
    normalizeRecoveryAnswer(recoveryAnswer)
  );
}

export function updateUserPassword(user, nextPassword, now = new Date()) {
  const normalizedPassword = assertValidPassword(nextPassword);
  const timestamp = new Date(now).toISOString();

  return {
    ...user,
    password: normalizedPassword,
    authProvider: user?.googleSubject ? 'google' : 'password',
    updatedAt: timestamp,
    passwordUpdatedAt: timestamp,
  };
}
