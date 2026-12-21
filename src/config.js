import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const root = path.resolve(import.meta.dirname, '..');

const fileEnv = {};
try {
  for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) fileEnv[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}

const get = (k, d) => process.env[k] ?? fileEnv[k] ?? d;

const dataDir = path.resolve(root, get('DATA_DIR', 'data'));
fs.mkdirSync(dataDir, { recursive: true });

let secret = get('SESSION_SECRET', '');
if (!secret) {
  const f = path.join(dataDir, 'secret');
  try { secret = fs.readFileSync(f, 'utf8').trim(); } catch {}
  if (!secret) { secret = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(f, secret); }
}

export const config = {
  root,
  dataDir,
  port: +get('PORT', 8080),
  botToken: get('BOT_TOKEN', ''),
  adminPassword: get('ADMIN_PASSWORD', 'admin'),
  secret,
  dbPath: get('DB_PATH', path.join(dataDir, 'usta.db')),
  tz: +get('TZ_OFFSET_MIN', 300),
};
