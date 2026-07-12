import 'dotenv/config';
import { createReadStream } from 'node:fs';
import { promises as fs } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { URL } from 'node:url';
import pool from './db.js';
import { initDb } from './initDb.js';
import { isFileStoragePreferred } from './storageMode.js';
import {
  createApplication,
  createManagedUser,
  getApplications,
  getBootstrapData,
  getUsers,
  loginUser,
  loginWithGoogle,
  recoverPassword,
  registerOwner,
  resendRegistrationCode,
  resetData,
  verifyRegistrationCode,
  runAutomaticReminderSweep,
  updateApplication,
  updateManagedUser,
  updateSystemContent,
  updateSystemSettings,
} from './runtimeStorage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');
const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 4000;
const REMINDER_SWEEP_INTERVAL_MS = Number(process.env.REMINDER_SWEEP_INTERVAL_MS || 15 * 60 * 1000);

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
};

function getNoStoreHeaders() {
  return {
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  };
}

function getApiHeaders() {
  return {
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
    ...getNoStoreHeaders(),
  };
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, getApiHeaders());
  response.end(JSON.stringify(payload));
}

function notFound(response) {
  sendJson(response, 404, { message: 'Route not found.' });
}

async function readJsonBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  if (!chunks.length) return {};

  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function fileExists(filePath) {
  try {
    const stats = await fs.stat(filePath);
    return stats.isFile();
  } catch {
    return false;
  }
}

async function resolveStaticAsset(requestedPath) {
  const normalizedPath = requestedPath === '/' ? '/index.html' : requestedPath;
  const candidatePaths = [DIST_DIR, PUBLIC_DIR].map((root) => path.resolve(root, `.${normalizedPath}`));

  for (const candidatePath of candidatePaths) {
    const allowedRoots = [DIST_DIR, PUBLIC_DIR];
    const isInsideAllowedRoot = allowedRoots.some((root) => candidatePath.startsWith(root));
    if (isInsideAllowedRoot && (await fileExists(candidatePath))) {
      return candidatePath;
    }
  }

  return null;
}

async function serveFile(response, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[extension] || 'application/octet-stream';

  response.writeHead(200, { 'Content-Type': contentType, ...getNoStoreHeaders() });

  await new Promise((resolve, reject) => {
    const stream = createReadStream(filePath);
    stream.on('error', reject);
    stream.on('end', resolve);
    stream.pipe(response);
  });
}

async function serveClientApp(requestUrl, response) {
  const requestedPath = decodeURIComponent(requestUrl.pathname);
  const staticAsset = await resolveStaticAsset(requestedPath);

  if (staticAsset) {
    await serveFile(response, staticAsset);
    return true;
  }

  const indexFile = path.join(DIST_DIR, 'index.html');
  const hasBuiltClient = await fileExists(indexFile);

  if (!hasBuiltClient) {
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(
      "Frontend build not found. Run 'npm run build' and restart the server to serve the production app."
    );
    return true;
  }

  if (path.extname(requestedPath)) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Static asset not found.');
    return true;
  }

  await serveFile(response, indexFile);
  return true;
}

async function runReminderSweepJob() {
  try {
    const processed = await runAutomaticReminderSweep();
    if (processed > 0) {
      console.log(`BizPermit reminder sweep processed ${processed} renewal reminder(s).`);
    }
  } catch (error) {
    console.error('BizPermit reminder sweep failed:', error instanceof Error ? error.message : error);
  }
}

async function testDatabaseConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('MySQL connected successfully.');
    connection.release();
  } catch (error) {
    console.error('MySQL connection failed:', error instanceof Error ? error.message : error);
  }
}

const server = http.createServer(async (request, response) => {
  if (!request.url) {
    return notFound(response);
  }

  if (request.method === 'OPTIONS') {
    response.writeHead(204, getApiHeaders());
    response.end();
    return;
  }

  const requestUrl = new URL(request.url, `http://${request.headers.host || `${HOST}:${PORT}`}`);

  try {
    if (request.method === 'GET' && requestUrl.pathname === '/health') {
      return sendJson(response, 200, { status: 'ok' });
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/db-test') {
      const users = await getUsers();
      return sendJson(response, 200, { users });
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/bootstrap') {
      const data = await getBootstrapData();
      return sendJson(response, 200, data);
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/users') {
      const users = await getUsers();
      return sendJson(response, 200, { users });
    }

    if (request.method === 'GET' && requestUrl.pathname === '/api/applications') {
      const applications = await getApplications();
      return sendJson(response, 200, { applications });
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/login') {
      const body = await readJsonBody(request);
      const user = await loginUser(body);
      return sendJson(response, 200, { user });
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/google-login') {
      const body = await readJsonBody(request);
      const user = await loginWithGoogle(body);
      return sendJson(response, 200, { user });
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/register') {
      const body = await readJsonBody(request);
      const result = await registerOwner(body);
      return sendJson(response, 201, result);
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/verify-code') {
      const body = await readJsonBody(request);
      const result = await verifyRegistrationCode(body);
      return sendJson(response, 200, result);
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/resend-code') {
      const body = await readJsonBody(request);
      const result = await resendRegistrationCode(body);
      return sendJson(response, 200, result);
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/password-recovery') {
      const body = await readJsonBody(request);
      const result = await recoverPassword(body);
      return sendJson(response, 200, result);
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/users') {
      const body = await readJsonBody(request);
      const user = await createManagedUser(body.payload || body, body.currentUser || null);
      return sendJson(response, 201, { user });
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/applications') {
      const body = await readJsonBody(request);
      const application = await createApplication(body);
      return sendJson(response, 201, { application });
    }

    if (request.method === 'POST' && requestUrl.pathname === '/api/reset') {
      const data = await resetData();
      return sendJson(response, 200, data);
    }

    if (request.method === 'PATCH' && requestUrl.pathname.startsWith('/api/applications/')) {
      const applicationId = requestUrl.pathname.split('/').pop();
      const body = await readJsonBody(request);
      const application = await updateApplication(applicationId, body);
      return sendJson(response, 200, { application });
    }

    if (request.method === 'PATCH' && requestUrl.pathname.startsWith('/api/users/')) {
      const userId = requestUrl.pathname.split('/').pop();
      const body = await readJsonBody(request);
      const user = await updateManagedUser(userId, body.changes || body, body.currentUser || null);
      return sendJson(response, 200, { user });
    }

    if (request.method === 'PATCH' && requestUrl.pathname === '/api/content') {
      const body = await readJsonBody(request);
      const content = await updateSystemContent(body.content || body);
      return sendJson(response, 200, { content });
    }

    if (request.method === 'PATCH' && requestUrl.pathname === '/api/settings') {
      const body = await readJsonBody(request);
      const settings = await updateSystemSettings(body.settings || body);
      return sendJson(response, 200, { settings });
    }

    if (request.method === 'GET') {
      const served = await serveClientApp(requestUrl, response);
      if (served) return;
    }

    return notFound(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected server error.';
    const clientStatus = /invalid|required|incorrect|expired|not found|already registered|recovery answer|verification code|please use/i.test(message)
      ? 400
      : 500;

    if (clientStatus === 500) {
      console.error('BizPermit API error:', error);
    }

    return sendJson(response, clientStatus, { message });
  }
});

async function startServer() {
  if (isFileStoragePreferred()) {
    console.log('BizPermit storage mode: file (server/data.json)');
  } else {
    try {
      await initDb();
    } catch (error) {
      console.warn(
        'BizPermit could not connect to MySQL during startup. Falling back to local JSON storage.',
        error instanceof Error ? error.message : error
      );
    }
  }

  server.listen(PORT, HOST, async () => {
    console.log(`BizPermit server running at http://${HOST}:${PORT}`);
    if (!isFileStoragePreferred()) {
      await testDatabaseConnection();
    }
    await runReminderSweepJob();
    setInterval(runReminderSweepJob, REMINDER_SWEEP_INTERVAL_MS).unref();
  });
}

startServer().catch((error) => {
  console.error('BizPermit failed to start:', error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
