import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

export const db = new DatabaseSync(config.dbPath);

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  login TEXT UNIQUE,
  pass_hash TEXT,
  device_id TEXT,                 -- tasdiqlangan telefon
  device_model TEXT,
  pending_device TEXT,            -- tasdiq kutayotgan yangi telefon
  pending_model TEXT,
  status TEXT NOT NULL DEFAULT 'active',      -- active | blocked
  consent_at INTEGER,
  note TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tokens (
  hash TEXT PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  device_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_used INTEGER
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  -- gps_off | gps_on | mock | phone_off | boot | perm_off | battery_low
  type TEXT NOT NULL,
  note TEXT
);
CREATE INDEX IF NOT EXISTS events_w_ts ON events(worker_id, ts);

CREATE TABLE IF NOT EXISTS points (
  worker_id INTEGER NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL,
  acc REAL, speed REAL, mock INTEGER DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS points_w_ts ON points(worker_id, ts);

-- ilova har daqiqada yuboradigan "tirikman" signali
CREATE TABLE IF NOT EXISTS beats (
  worker_id INTEGER NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  gps INTEGER, battery INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS beats_w_ts ON beats(worker_id, ts);

-- telefon holati ("Telefon tayyormi?")
CREATE TABLE IF NOT EXISTS device_status (
  worker_id INTEGER PRIMARY KEY REFERENCES workers(id) ON DELETE CASCADE,
  ts INTEGER NOT NULL,
  data TEXT NOT NULL
);

-- rahbar nom bergan joylar: ofis, ombor, doimiy mijoz. quiet = bu yerda uzoq turish normal
CREATE TABLE IF NOT EXISTS places (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL,
  r INTEGER NOT NULL DEFAULT 100,
  quiet INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

-- koordinata -> manzil (OpenStreetMap) keshi
CREATE TABLE IF NOT EXISTS geo (key TEXT PRIMARY KEY, addr TEXT NOT NULL, ts INTEGER NOT NULL);

CREATE TABLE IF NOT EXISTS notified (key TEXT PRIMARY KEY, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admins (chat_id INTEGER PRIMARY KEY, name TEXT, ts INTEGER NOT NULL);
`);

export const DEFAULTS = {
  work_start: '09:00',
  work_end: '18:00',
  work_days: '1,2,3,4,5,6',
  stop_warn: 15,       // bir joyda shu daqiqadan uzun turish: sariq
  stop_min: 60,        // shu daqiqadan uzun: qizil, "qolib ketdi"
  radius_m: 100,       // to'xtash radiusi
  gps_grace: 2,        // GPS o'chirilishiga kechirim, daq
  lost_grace: 5,       // shu daqiqa signal kelmasa: kuzatuv uzildi
  summary_time: '18:30',
  warn_tg: 0,          // sariq ogohlantirish ham Telegram'ga borsinmi
};
export const NUM = new Set(Object.keys(DEFAULTS).filter((k) => typeof DEFAULTS[k] === 'number'));

export const all = (sql, ...p) => db.prepare(sql).all(...p);
export const one = (sql, ...p) => db.prepare(sql).get(...p);
export const run = (sql, ...p) => db.prepare(sql).run(...p);

export function getSettings() {
  const s = { ...DEFAULTS };
  for (const r of all('SELECT key, value FROM settings')) if (r.key in DEFAULTS) s[r.key] = NUM.has(r.key) ? +r.value : r.value;
  return s;
}

export function setSettings(obj) {
  for (const [k, v] of Object.entries(obj)) {
    if (!(k in DEFAULTS)) continue;
    run('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', k, String(v));
  }
  return getSettings();
}

export const getPlaces = () => all('SELECT id, name, lat, lng, r, quiet FROM places ORDER BY name');

export const tx = (fn) => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
