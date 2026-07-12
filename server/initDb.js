import pool from './db.js';
import { createSeedData } from '../shared/seedData.js';
import { ensureUserShape } from '../shared/accountModel.js';
import { normalizeContent, normalizeSettings } from '../shared/systemContent.js';

function toDbDateTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

async function columnExists(connection, tableName, columnName) {
  const [rows] = await connection.query(
    `
      SELECT 1
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND COLUMN_NAME = ?
      LIMIT 1
    `,
    [tableName, columnName]
  );

  return rows.length > 0;
}

async function addColumnIfMissing(connection, tableName, columnName, definition) {
  if (await columnExists(connection, tableName, columnName)) {
    return;
  }

  await connection.query(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
}

async function indexExists(connection, tableName, indexName) {
  const [rows] = await connection.query(
    `
      SELECT 1
      FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = ?
        AND INDEX_NAME = ?
      LIMIT 1
    `,
    [tableName, indexName]
  );

  return rows.length > 0;
}

async function addIndexIfMissing(connection, tableName, indexName, definitionSql) {
  if (await indexExists(connection, tableName, indexName)) {
    return;
  }

  await connection.query(`ALTER TABLE ${tableName} ADD ${definitionSql}`);
}

async function ensureTables(connection) {
  await connection.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(80) PRIMARY KEY,
      full_name VARCHAR(160) NOT NULL,
      email VARCHAR(160) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL DEFAULT '',
      role ENUM('owner', 'staff', 'admin') NOT NULL DEFAULT 'owner',
      business_name VARCHAR(160) NOT NULL DEFAULT '',
      office_name VARCHAR(160) NOT NULL DEFAULT '',
      recovery_answer VARCHAR(255) NOT NULL,
      auth_provider ENUM('password', 'google') NOT NULL DEFAULT 'password',
      google_subject VARCHAR(255) NULL,
      avatar_url TEXT NULL,
      status VARCHAR(60) NOT NULL DEFAULT 'active',
      created_by VARCHAR(160) NOT NULL DEFAULT 'System',
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      password_updated_at DATETIME NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS pending_registrations (
      id VARCHAR(80) PRIMARY KEY,
      full_name VARCHAR(160) NOT NULL,
      email VARCHAR(160) NOT NULL UNIQUE,
      password VARCHAR(255) NOT NULL,
      business_name VARCHAR(160) NOT NULL DEFAULT '',
      office_name VARCHAR(160) NOT NULL DEFAULT 'Business Owner Portal',
      recovery_answer VARCHAR(255) NOT NULL,
      verification_code VARCHAR(12) NOT NULL,
      verification_expires_at DATETIME NOT NULL,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS applications (
      id VARCHAR(80) PRIMARY KEY,
      queue_number VARCHAR(60) NOT NULL UNIQUE,
      owner_id VARCHAR(80) NOT NULL,
      owner_email VARCHAR(160) NOT NULL,
      owner_name VARCHAR(160) NOT NULL,
      applicant_name VARCHAR(160) NOT NULL,
      business_name VARCHAR(160) NOT NULL,
      trade_name VARCHAR(160) NOT NULL DEFAULT '',
      application_types LONGTEXT NOT NULL,
      transfer_types LONGTEXT NULL,
      amendments LONGTEXT NULL,
      mode_of_payment VARCHAR(80) NOT NULL DEFAULT '',
      status VARCHAR(80) NOT NULL DEFAULT 'Pending',
      status_remarks TEXT NULL,
      assigned_staff_name VARCHAR(160) NOT NULL DEFAULT '',
      schedule_date DATE NULL,
      time_slot VARCHAR(80) NULL,
      date_of_application DATE NULL,
      expiry_date DATE NULL,
      approved_at DATETIME NULL,
      business_activities LONGTEXT NOT NULL,
      form_data LONGTEXT NOT NULL,
      timeline LONGTEXT NOT NULL,
      last_updated_by VARCHAR(160) NOT NULL DEFAULT '',
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      CONSTRAINT fk_applications_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS system_content (
      id INT PRIMARY KEY,
      requirements_json LONGTEXT NOT NULL,
      fees_json LONGTEXT NOT NULL,
      updated_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS system_settings (
      id INT PRIMARY KEY,
      staff_action_reminder TEXT NOT NULL,
      public_announcement TEXT NOT NULL,
      updated_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await connection.query(`
    CREATE TABLE IF NOT EXISTS notification_logs (
      id VARCHAR(80) PRIMARY KEY,
      type VARCHAR(80) NOT NULL,
      channel VARCHAR(40) NOT NULL,
      recipient VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      status VARCHAR(60) NOT NULL,
      message TEXT NOT NULL,
      provider VARCHAR(100) NOT NULL DEFAULT '',
      application_id VARCHAR(80) NULL,
      queue_number VARCHAR(60) NOT NULL DEFAULT '',
      business_name VARCHAR(255) NOT NULL DEFAULT '',
      metadata_json LONGTEXT NULL,
      created_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await addColumnIfMissing(connection, 'users', 'auth_provider', "ENUM('password','google') NOT NULL DEFAULT 'password'");
  await addColumnIfMissing(connection, 'users', 'google_subject', 'VARCHAR(255) NULL');
  await addColumnIfMissing(connection, 'users', 'avatar_url', 'TEXT NULL');
  await addColumnIfMissing(connection, 'users', 'status', "VARCHAR(60) NOT NULL DEFAULT 'active'");
  await addColumnIfMissing(connection, 'users', 'created_by', "VARCHAR(160) NOT NULL DEFAULT 'System'");
  await addColumnIfMissing(connection, 'users', 'password_updated_at', 'DATETIME NULL');
  await addColumnIfMissing(connection, 'users', 'business_name', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'users', 'office_name', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'users', 'recovery_answer', "VARCHAR(255) NOT NULL DEFAULT ''");

  await addColumnIfMissing(connection, 'applications', 'owner_id', "VARCHAR(80) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'owner_email', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'owner_name', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'applicant_name', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'business_name', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'trade_name', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'application_types', 'LONGTEXT NOT NULL');
  await addColumnIfMissing(connection, 'applications', 'transfer_types', 'LONGTEXT NULL');
  await addColumnIfMissing(connection, 'applications', 'amendments', 'LONGTEXT NULL');
  await addColumnIfMissing(connection, 'applications', 'mode_of_payment', "VARCHAR(80) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'status_remarks', 'TEXT NULL');
  await addColumnIfMissing(connection, 'applications', 'assigned_staff_name', "VARCHAR(160) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'applications', 'schedule_date', 'DATE NULL');
  await addColumnIfMissing(connection, 'applications', 'time_slot', 'VARCHAR(80) NULL');
  await addColumnIfMissing(connection, 'applications', 'date_of_application', 'DATE NULL');
  await addColumnIfMissing(connection, 'applications', 'expiry_date', 'DATE NULL');
  await addColumnIfMissing(connection, 'applications', 'approved_at', 'DATETIME NULL');
  await addColumnIfMissing(connection, 'applications', 'business_activities', 'LONGTEXT NOT NULL');
  await addColumnIfMissing(connection, 'applications', 'form_data', 'LONGTEXT NOT NULL');
  await addColumnIfMissing(connection, 'applications', 'timeline', 'LONGTEXT NOT NULL');
  await addColumnIfMissing(connection, 'applications', 'last_updated_by', "VARCHAR(160) NOT NULL DEFAULT ''");

  await addColumnIfMissing(connection, 'notification_logs', 'metadata_json', 'LONGTEXT NULL');
  await addColumnIfMissing(connection, 'notification_logs', 'application_id', 'VARCHAR(80) NULL');
  await addColumnIfMissing(connection, 'notification_logs', 'queue_number', "VARCHAR(60) NOT NULL DEFAULT ''");
  await addColumnIfMissing(connection, 'notification_logs', 'business_name', "VARCHAR(255) NOT NULL DEFAULT ''");
  await addIndexIfMissing(connection, 'notification_logs', 'idx_notification_application_id', 'INDEX idx_notification_application_id (application_id)');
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
    [
      normalized.staffActionReminder || '',
      normalized.publicAnnouncement || '',
      toDbDateTime(new Date()),
    ]
  );
}

async function ensureSeedData(connection) {
  const seed = createSeedData();
  const [rows] = await connection.query('SELECT COUNT(*) AS total FROM users');
  const totalUsers = Number(rows?.[0]?.total || 0);

  if (totalUsers === 0) {
    for (const user of seed.users) {
      await upsertUser(connection, user);
    }
  } else {
    for (const user of seed.users) {
      const [existing] = await connection.query('SELECT id FROM users WHERE email = ? LIMIT 1', [user.email]);
      if (!existing.length) {
        await upsertUser(connection, user);
      }
    }
  }

  const [contentRows] = await connection.query('SELECT id FROM system_content WHERE id = 1 LIMIT 1');
  if (!contentRows.length) {
    await upsertSystemContent(connection, seed.content);
  }

  const [settingsRows] = await connection.query('SELECT id FROM system_settings WHERE id = 1 LIMIT 1');
  if (!settingsRows.length) {
    await upsertSystemSettings(connection, seed.settings);
  }
}

let initialized = false;

export async function initDb() {
  if (initialized) {
    return;
  }

  const connection = await pool.getConnection();
  try {
    await ensureTables(connection);
    await ensureSeedData(connection);
    initialized = true;
    console.log('MySQL tables initialized successfully.');
  } finally {
    connection.release();
  }
}
