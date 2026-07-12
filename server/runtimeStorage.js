import * as dbStorage from './storage.js';
import * as fileStorage from './fileStorage.js';
import { isFileStoragePreferred } from './storageMode.js';

function isDatabaseUnavailable(error) {
  const message = error instanceof Error ? error.message : String(error || '');
  return /ECONNREFUSED|connect ETIMEDOUT|ER_ACCESS_DENIED|Unknown database|Can't connect to MySQL|POOL_CLOSED/i.test(
    message
  );
}

async function withFallback(methodName, args) {
  if (isFileStoragePreferred()) {
    return fileStorage[methodName](...args);
  }

  try {
    return await dbStorage[methodName](...args);
  } catch (error) {
    if (!isDatabaseUnavailable(error)) {
      throw error;
    }

    console.warn(
      `BizPermit storage fallback activated for ${methodName}:`,
      error instanceof Error ? error.message : error
    );
    return fileStorage[methodName](...args);
  }
}

export async function readData(...args) {
  return withFallback('readData', args);
}

export async function writeData(...args) {
  return withFallback('writeData', args);
}

export async function getBootstrapData(...args) {
  return withFallback('getBootstrapData', args);
}

export async function getUsers(...args) {
  return withFallback('getUsers', args);
}

export async function getApplications(...args) {
  return withFallback('getApplications', args);
}

export async function loginUser(...args) {
  return withFallback('loginUser', args);
}

export async function loginWithGoogle(...args) {
  return withFallback('loginWithGoogle', args);
}

export async function recoverPassword(...args) {
  return withFallback('recoverPassword', args);
}

export async function registerOwner(...args) {
  return withFallback('registerOwner', args);
}

export async function resendRegistrationCode(...args) {
  return withFallback('resendRegistrationCode', args);
}

export async function verifyRegistrationCode(...args) {
  return withFallback('verifyRegistrationCode', args);
}

export async function createManagedUser(...args) {
  return withFallback('createManagedUser', args);
}

export async function updateManagedUser(...args) {
  return withFallback('updateManagedUser', args);
}

export async function createApplication(...args) {
  return withFallback('createApplication', args);
}

export async function updateApplication(...args) {
  return withFallback('updateApplication', args);
}

export async function updateSystemContent(...args) {
  return withFallback('updateSystemContent', args);
}

export async function updateSystemSettings(...args) {
  return withFallback('updateSystemSettings', args);
}

export async function resetData(...args) {
  return withFallback('resetData', args);
}

export async function runAutomaticReminderSweep(...args) {
  return withFallback('runAutomaticReminderSweep', args);
}
