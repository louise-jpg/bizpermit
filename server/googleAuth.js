import { OAuth2Client } from 'google-auth-library';
import { assertValidPortalEmail } from '../shared/accountModel.js';

function getConfiguredClientIds() {
  return String(process.env.GOOGLE_CLIENT_ID || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

function createClient() {
  const clientIds = getConfiguredClientIds();
  if (!clientIds.length) {
    return null;
  }

  return new OAuth2Client(clientIds[0]);
}

let googleClient = createClient();

export function getGoogleAuthRuntime() {
  const clientIds = getConfiguredClientIds();

  return {
    googleAuthEnabled: clientIds.length > 0,
    googleClientId: clientIds[0] || '',
    googleClientIds: clientIds,
  };
}

export async function verifyGoogleCredential(credential = '') {
  const clientIds = getConfiguredClientIds();

  if (!clientIds.length) {
    throw new Error('Google Sign-In is not configured on the server yet.');
  }

  if (!credential) {
    throw new Error('Google credential token is required.');
  }

  if (!googleClient) {
    googleClient = createClient();
  }

  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: clientIds,
  });

  const payload = ticket.getPayload();

  if (!payload?.email || !payload.email_verified) {
    throw new Error('Google did not return a verified Gmail address.');
  }

  const normalizedEmail = assertValidPortalEmail(payload.email);

  return {
    email: normalizedEmail,
    emailVerified: Boolean(payload.email_verified),
    fullName: String(payload.name || normalizedEmail).trim(),
    givenName: String(payload.given_name || '').trim(),
    familyName: String(payload.family_name || '').trim(),
    picture: String(payload.picture || '').trim(),
    subject: String(payload.sub || '').trim(),
  };
}
