import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

/*
 * deploy/.env is the one settings file. Docker passes it to the server; in
 * development the same file fills every setting that .env.local leaves out,
 * so the Studio password, Google sign-in and Drive are the same on both. The
 * Drive key in deploy/secrets is picked up the same way.
 */
if (process.env.NODE_ENV !== 'production') {
  const root = process.cwd();
  const file = path.join(root, 'deploy', '.env');
  if (fs.existsSync(file)) {
    for (const [k, v] of Object.entries(parseEnv(fs.readFileSync(file, 'utf8')))) if (!process.env[k]) process.env[k] = v;
  }
  // DOCKER_DB_PORT in .env.local: use the database of the site running in Docker on this computer
  if (!process.env.DATABASE_URL && process.env.DOCKER_DB_PORT && process.env.POSTGRES_PASSWORD) {
    process.env.DATABASE_URL = `postgres://gallery:${encodeURIComponent(process.env.POSTGRES_PASSWORD)}@127.0.0.1:${process.env.DOCKER_DB_PORT}/gallery`;
  }
  const key = path.join(root, 'deploy', 'secrets', 'drive-key.json');
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_FILE && !process.env.GOOGLE_SERVICE_ACCOUNT_JSON && fs.existsSync(key)) process.env.GOOGLE_SERVICE_ACCOUNT_FILE = key;
}

function str(name: string, fallback = ''): string {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

const isProd = process.env.NODE_ENV === 'production';

function secret(): string {
  const s = str('APP_SECRET');
  if (s.length >= 32) return s;
  if (isProd && process.env.NEXT_PHASE !== 'phase-production-build') {
    throw new Error('APP_SECRET must be set to a random string of at least 32 characters.');
  }
  return 'dev-only-secret-do-not-use-in-production-0000';
}

export const env = {
  isProd,
  /** What is saved in Studio > Settings is left out: the way back in after a wrong value (src/lib/settings.ts). */
  ignoreStudioSettings: str('STUDIO_SETTINGS').toLowerCase() === 'off',
  // The address, the sign-in and Drive are here only as the file gives them: read them through settings(), where the Studio's go on top
  siteUrlSet: str('SITE_URL') !== '',
  siteUrl: str('SITE_URL', 'http://localhost:3000').replace(/\/$/, ''),
  get secret() {
    return secret();
  },
  databaseUrl: str('DATABASE_URL'),
  dataDir: path.resolve(str('DATA_DIR', '.data')),
  adminEmails: str('ADMIN_EMAILS')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  googleClientId: str('GOOGLE_CLIENT_ID'),
  googleClientSecret: str('GOOGLE_CLIENT_SECRET'),
  adminPassword: str('ADMIN_PASSWORD'),
  // The mailbox quotes are sent from. Google shows app passwords in groups of four; the spaces don't count.
  mail: {
    host: str('MAIL_HOST', 'smtp.gmail.com'),
    port: Number(str('MAIL_PORT', '465')),
    user: str('MAIL_USER').trim(),
    password: str('MAIL_HOST') ? str('MAIL_PASSWORD') : str('MAIL_PASSWORD').replace(/\s/g, ''),
  },
  driveMode: str('DRIVE_MODE', 'mock') as 'mock' | 'google',
  mockDriveDir: path.resolve(str('MOCK_DRIVE_DIR', '.data/mock-drive')),
  driveRootFolderId: str('DRIVE_ROOT_FOLDER_ID'),
  // The key can sit in a file (GOOGLE_SERVICE_ACCOUNT_FILE, e.g. a Docker secret)
  // or inline in GOOGLE_SERVICE_ACCOUNT_JSON. The file wins when both are set.
  hasServiceAccount: Boolean(str('GOOGLE_SERVICE_ACCOUNT_FILE') || str('GOOGLE_SERVICE_ACCOUNT_JSON')),
  get serviceAccountJson() {
    const file = str('GOOGLE_SERVICE_ACCOUNT_FILE');
    return file ? fs.readFileSync(file, 'utf8') : str('GOOGLE_SERVICE_ACCOUNT_JSON');
  },
  storageMode: str('STORAGE_MODE', 'local') as 'local',
  localStorageDir: path.resolve(str('LOCAL_STORAGE_DIR', '.data/storage')),
};
