const rawMode = String(process.env.STORAGE_MODE || '').trim().toLowerCase();

export function getPreferredStorageMode() {
  if (rawMode === 'mysql' || rawMode === 'database' || rawMode === 'db') {
    return 'mysql';
  }

  return 'file';
}

export function isFileStoragePreferred() {
  return getPreferredStorageMode() === 'file';
}

export function isMySqlStoragePreferred() {
  return getPreferredStorageMode() === 'mysql';
}
