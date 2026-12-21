// Montajchi ilovasi (Android) uchun API: /app/api/...
// Montajchi faqat bir marta kiradi. Keyin ilova fonda joylashuvni o'zi yuboradi (/sync), montajchi hech narsa bosmaydi.
import crypto from 'node:crypto';
import { config } from './config.js';
import { one, run, getSettings, tx } from './db.js';
import { dayKey, dayStart, hm } from './time.js';
import { isWorkday, workerDay } from './service.js';
import { notifyAdmins, esc } from './telegram.js';
import { parseHM } from './time.js';

const MIN = 60000;

// ---------- parol va token ----------
export function hashPass(p) {
  const salt = crypto.randomBytes(16);
  return 's1$' + salt.toString('hex') + '$' + crypto.scryptSync(String(p), salt, 32).toString('hex');
}
export function checkPass(p, h) {
  if (!h || !h.startsWith('s1$')) return false;
  const [, salt, hex] = h.split('$');
  const a = crypto.scryptSync(String(p), Buffer.from(salt, 'hex'), 32), b = Buffer.from(hex, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export const genPass = () => String(crypto.randomInt(100000, 999999));
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');

function authWorker(req) {
  const m = (req.headers.authorization || '').match(/^Bearer\s+(\S+)$/);
  if (!m) return null;
  const t = one('SELECT * FROM tokens WHERE hash = ?', sha(m[1]));
  if (!t) return null;
  const w = one('SELECT * FROM workers WHERE id = ?', t.worker_id);
  if (!w || w.status !== 'active' || w.device_id !== t.device_id) return null;
  run('UPDATE tokens SET last_used = ? WHERE hash = ?', Date.now(), t.hash);
  return w;
}

const appSettings = (s) => ({
  work_start: s.work_start, work_end: s.work_end, work_days: s.work_days,
  server_now: Date.now(), tz: config.tz,
});

/** ts shu kunning ish oynasidami (maxfiylik: ish vaqtidan tashqari ma'lumot saqlanmaydi) */
function inWork(ts, s) {
  const k = dayKey(ts);
  if (!isWorkday(k, s)) return false;
  const d0 = dayStart(k);
  return ts >= d0 + (parseHM(s.work_start) - 15) * MIN && ts <= d0 + (parseHM(s.work_end) + 5) * MIN;
}

function state(w) {
  const s = getSettings();
  const d = workerDay(w, dayKey(), Date.now(), s, undefined, { addr: false });
  return {
    worker: { id: w.id, name: w.name, consent: !!w.consent_at },
    settings: appSettings(s),
    inWindow: d.inWindow,
    today: { km: d.stats.km, first: d.stats.first },
  };
}

const once = (key) => {
  if (one('SELECT 1 FROM notified WHERE key = ?', key)) return false;
  run('INSERT INTO notified(key, ts) VALUES(?, ?)', key, Date.now());
  return true;
};

const EVT = new Set(['gps_off', 'gps_on', 'mock', 'phone_off', 'boot', 'perm_off', 'battery_low', 'app_closed']);

// ---------- marshrutlar ----------
export async function appApi(req, res, url, { json, bad, body }) {
  const p = url.pathname.slice('/app/api'.length), m = req.method;
  const s = getSettings();

  if (p === '/login' && m === 'POST') {
    const b = await body(req);
    const w = one('SELECT * FROM workers WHERE lower(login) = lower(?)', String(b.login || '').trim());
    if (!w || !checkPass(b.password || '', w.pass_hash)) return bad(res, 'Login yoki parol noto\'g\'ri', 401);
    if (w.status !== 'active') return bad(res, 'Hisob bloklangan. Rahbarga murojaat qiling.', 403);
    const dev = String(b.device_id || '').slice(0, 64), model = String(b.model || '').slice(0, 80);
    if (!dev) return bad(res, 'Qurilma aniqlanmadi');
    if (!w.device_id) run('UPDATE workers SET device_id = ?, device_model = ?, pending_device = NULL, pending_model = NULL WHERE id = ?', dev, model, w.id);
    else if (w.device_id !== dev) {
      const fresh = w.pending_device !== dev;
      run('UPDATE workers SET pending_device = ?, pending_model = ? WHERE id = ?', dev, model, w.id);
      if (fresh) await notifyAdmins(`📱 <b>${esc(w.name)}</b> yangi telefondan kirmoqchi: ${esc(model)}.\nPanel → Montajchilar bo'limida tasdiqlang.`);
      return json(res, 403, { error: 'Bu yangi telefon. Rahbar panelda tasdiqlagandan keyin qayta kiring.', code: 'new_device' });
    }
    const token = crypto.randomBytes(32).toString('base64url');
    run('INSERT INTO tokens(hash, worker_id, device_id, created_at) VALUES(?, ?, ?, ?)', sha(token), w.id, dev, Date.now());
    return json(res, 200, { token, ...state(one('SELECT * FROM workers WHERE id = ?', w.id)) });
  }

  const w = authWorker(req);
  if (!w) return bad(res, 'Qayta kiring', 401);

  if (p === '/state') return json(res, 200, state(w));

  if (p === '/consent' && m === 'POST') {
    run('UPDATE workers SET consent_at = COALESCE(consent_at, ?) WHERE id = ?', Date.now(), w.id);
    return json(res, 200, state(one('SELECT * FROM workers WHERE id = ?', w.id)));
  }

  if (p === '/logout' && m === 'POST') {
    const t = (req.headers.authorization || '').split(' ')[1];
    if (t) run('DELETE FROM tokens WHERE hash = ?', sha(t));
    return json(res, 200, { ok: true });
  }

  // Fon xizmati: nuqtalar, hodisalar, tirik signal, telefon holati
  if (p === '/sync' && m === 'POST') {
    const b = await body(req);
    const now = Date.now();
    const okTs = (t) => Number.isFinite(t) && t > now - 3 * 86400000 && t < now + 5 * MIN;
    let np = 0;
    tx(() => {
      for (const x of (Array.isArray(b.points) ? b.points : []).slice(0, 5000)) {
        const ts = Math.round(+x.ts), lat = +x.lat, lng = +x.lng;
        if (!okTs(ts) || !inWork(ts, s) || !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) continue;
        run('INSERT OR IGNORE INTO points(worker_id, ts, lat, lng, acc, speed, mock) VALUES(?, ?, ?, ?, ?, ?, ?)',
          w.id, ts, lat, lng, Number.isFinite(+x.acc) ? +x.acc : null, Number.isFinite(+x.speed) ? +x.speed : null, x.mock ? 1 : 0);
        np++;
      }
      for (const x of (Array.isArray(b.beats) ? b.beats : []).slice(0, 3000)) {
        const ts = Math.round(+x.ts);
        if (!okTs(ts) || !inWork(ts, s)) continue;
        run('INSERT OR IGNORE INTO beats(worker_id, ts, gps, battery) VALUES(?, ?, ?, ?)', w.id, ts, x.gps ? 1 : 0, Number.isFinite(+x.battery) ? Math.round(+x.battery) : null);
      }
      for (const x of (Array.isArray(b.events) ? b.events : []).slice(0, 500)) {
        const ts = Math.round(+x.ts);
        if (!okTs(ts) || !EVT.has(x.type)) continue;
        if (!inWork(ts, s) && !['phone_off', 'boot'].includes(x.type)) continue;
        const dup = one('SELECT 1 FROM events WHERE worker_id = ? AND ts = ? AND type = ?', w.id, ts, x.type);
        if (!dup) run('INSERT INTO events(worker_id, ts, type, note) VALUES(?, ?, ?, ?)', w.id, ts, x.type, String(x.note || '').slice(0, 200) || null);
      }
      if (b.status && typeof b.status === 'object') {
        run('INSERT INTO device_status(worker_id, ts, data) VALUES(?, ?, ?) ON CONFLICT(worker_id) DO UPDATE SET ts = excluded.ts, data = excluded.data',
          w.id, now, JSON.stringify(b.status).slice(0, 2000));
      }
    });
    // darhol xabarlar
    for (const x of Array.isArray(b.events) ? b.events : []) {
      const ts = Math.round(+x.ts);
      if (!okTs(ts) || now - ts > 15 * MIN || !inWork(ts, s)) continue;
      if (x.type === 'gps_off' && once(`gpsoff|${w.id}|${ts}`)) await notifyAdmins(`📵 <b>${esc(w.name)}</b> GPS'ni o'chirdi (${hm(ts)}).`);
      if (x.type === 'mock' && once(`mock|${w.id}|${dayKey(ts)}`)) await notifyAdmins(`🛑 <b>${esc(w.name)}</b> telefonida soxta GPS dasturi aniqlandi (${hm(ts)}).`);
    }
    return json(res, 200, { ok: true, saved: np, settings: appSettings(s) });
  }

  return bad(res, 'Topilmadi', 404);
}
