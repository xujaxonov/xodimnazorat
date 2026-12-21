import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';
import { all, one, run, getSettings, setSettings, getPlaces, DEFAULTS, NUM } from './db.js';
import { buildDay, track, report, deviceStatus, placeName } from './service.js';
import { dayKey, addDays, hm, dur } from './time.js';
import { botEnabled } from './telegram.js';
import { appApi, hashPass, genPass } from './appapi.js';

const PUB = path.join(config.root, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.apk': 'application/vnd.android.package-archive' };
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// ---------- sessiya ----------
const sign = (v) => crypto.createHmac('sha256', config.secret).update(v).digest('base64url');
const makeToken = () => { const exp = String(Date.now() + 30 * 86400000); return exp + '.' + sign(exp); };
function authed(req) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)un=([^;]+)/);
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const tries = new Map();

// ---------- yordamchilar ----------
const json = (res, code, data) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };
const bad = (res, msg, code = 400) => json(res, code, { error: msg });
const bodyLimit = (limit) => async (req) => {
  let s = '';
  for await (const c of req) { s += c; if (s.length > limit) throw Object.assign(new Error('So\'rov juda katta'), { code: 413 }); }
  try { return s ? JSON.parse(s) : {}; } catch { throw Object.assign(new Error('JSON noto\'g\'ri'), { code: 400 }); }
};
const body = bodyLimit(200_000);
const str = (v, max = 200) => (v == null || v === '' ? null : String(v).trim().slice(0, max) || null);
const num = (v) => (v === '' || v == null || !isFinite(+v) ? null : +v);

function csv(rows) {
  const q = (v) => { const s = String(v ?? ''); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '\uFEFF' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}
const sendCsv = (res, name, rows) => {
  res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"` });
  res.end(csv(rows));
};
const comma = (n) => String(n).replace('.', ',');

const workerOut = (w) => {
  const { pass_hash, ...rest } = w;
  return { ...rest, device: deviceStatus(w.id), last_seen: one('SELECT MAX(ts) t FROM beats WHERE worker_id = ?', w.id)?.t ?? null };
};

function placeFields(b) {
  const f = {};
  if ('name' in b) f.name = str(b.name, 80);
  if ('lat' in b) f.lat = num(b.lat);
  if ('lng' in b) f.lng = num(b.lng);
  if ('r' in b) { const r = num(b.r); f.r = r == null ? 100 : Math.max(30, Math.min(2000, Math.round(r))); }
  if ('quiet' in b) f.quiet = b.quiet ? 1 : 0;
  if (f.lat != null && (f.lat < -90 || f.lat > 90)) f.lat = null;
  if (f.lng != null && (f.lng < -180 || f.lng > 180)) f.lng = null;
  return f;
}

const SEG = { s: 'Turdi', r: "Yo'lda", g: "GPS o'chirilgan", n: "Ma'lumot yo'q" };

// ---------- panel API ----------
async function api(req, res, url) {
  const p = url.pathname, m = req.method;

  if (p === '/api/login' && m === 'POST') {
    const ip = req.socket.remoteAddress;
    const t = tries.get(ip) || { n: 0, at: 0 };
    if (t.n >= 5 && Date.now() - t.at < 10 * 60000) return bad(res, 'Ko\'p urinish. 10 daqiqadan so\'ng qayta urining.', 429);
    const b = await body(req);
    const ok = typeof b.password === 'string' && b.password.length === config.adminPassword.length &&
      crypto.timingSafeEqual(Buffer.from(b.password), Buffer.from(config.adminPassword));
    if (!ok) { tries.set(ip, { n: t.n + 1, at: Date.now() }); return bad(res, 'Parol noto\'g\'ri', 401); }
    tries.delete(ip);
    res.setHeader('set-cookie', `un=${makeToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}`);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/logout') { res.setHeader('set-cookie', 'un=; Path=/; Max-Age=0'); return json(res, 200, { ok: true }); }
  if (!authed(req)) return bad(res, 'Kirish kerak', 401);

  if (p === '/api/me') {
    return json(res, 200, { ok: true, bot: botEnabled(), demo: process.env.DEMO === '1', today: dayKey(), admins: all('SELECT chat_id, name, ts FROM admins'), apk: fs.existsSync(path.join(PUB, 'montajchi.apk')) });
  }
  if (p === '/api/day') {
    const d = url.searchParams.get('date');
    return json(res, 200, buildDay(DAY_RE.test(d) ? d : dayKey()));
  }
  if (p === '/api/track') {
    const d = url.searchParams.get('date');
    return json(res, 200, track(+url.searchParams.get('worker'), DAY_RE.test(d) ? d : dayKey()));
  }
  // bir montajchining bir kuni, Excel uchun
  if (p === '/api/day.csv') {
    const d = DAY_RE.test(url.searchParams.get('date')) ? url.searchParams.get('date') : dayKey();
    const wid = +url.searchParams.get('worker');
    const w = buildDay(d).workers.find((x) => x.id === wid);
    if (!w) return bad(res, 'Topilmadi', 404);
    const rows = [[w.name, d], [], ['Boshlandi', 'Tugadi', 'Davomiyligi', 'Holat', 'Joy', 'Km', 'Koordinata']];
    for (const s of w.segs) {
      rows.push([hm(s.a), hm(s.b), dur(s.d), s.t === 's' && s.flag === 'bad' ? 'Uzoq turdi' : SEG[s.t], s.t === 's' ? placeName(s) || '' : '',
        s.t === 'r' ? comma(s.km) : '', s.lat != null ? `${s.lat.toFixed(6)}, ${s.lng.toFixed(6)}` : '']);
    }
    rows.push([], ['Jami yurgan yo\'li, km', comma(w.stats.km)], ['Yo\'lda', dur(w.stats.road)], ['Turgan', dur(w.stats.stop)], ['GPS o\'chiq', dur(w.stats.gps)], ['Ma\'lumot yo\'q', dur(w.stats.lost)]);
    return sendCsv(res, `${d}_${w.name.replace(/[^\p{L}\d]+/gu, '_')}.csv`, rows);
  }

  // montajchilar
  if (p === '/api/workers' && m === 'GET') {
    return json(res, 200, all(`SELECT * FROM workers w
      ORDER BY CASE WHEN w.pending_device IS NOT NULL THEN 0 WHEN w.status = 'active' THEN 1 ELSE 2 END, w.name`).map(workerOut));
  }
  if (p === '/api/workers' && m === 'POST') {
    const b = await body(req);
    const name = str(b.name, 80);
    if (!name) return bad(res, 'Ism kiritilmagan');
    const login = (str(b.login, 40) || name.split(' ')[0]).toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'usta';
    let lg = login, i = 1;
    while (one('SELECT 1 FROM workers WHERE login = ?', lg)) lg = login + ++i;
    const pass = genPass();
    const r = run("INSERT INTO workers(name, phone, note, login, pass_hash, status, created_at) VALUES(?, ?, ?, ?, ?, 'active', ?)",
      name, str(b.phone, 30), str(b.note, 300), lg, hashPass(pass), Date.now());
    return json(res, 200, { ...workerOut(one('SELECT * FROM workers WHERE id = ?', r.lastInsertRowid)), password: pass });
  }
  let mm = p.match(/^\/api\/workers\/(\d+)$/);
  if (mm) {
    const id = +mm[1];
    const w = one('SELECT * FROM workers WHERE id = ?', id);
    if (!w) return bad(res, 'Topilmadi', 404);
    if (m === 'PATCH') {
      const b = await body(req);
      const out = {};
      if ('name' in b || 'phone' in b || 'note' in b || 'status' in b) {
        run('UPDATE workers SET name = ?, phone = ?, note = ?, status = ? WHERE id = ?',
          'name' in b ? str(b.name, 80) || w.name : w.name, 'phone' in b ? str(b.phone, 30) : w.phone,
          'note' in b ? str(b.note, 300) : w.note, ['active', 'blocked'].includes(b.status) ? b.status : w.status, id);
      }
      if ('login' in b) {
        const lg = String(b.login || '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
        if (!lg) return bad(res, 'Login noto\'g\'ri');
        if (one('SELECT 1 FROM workers WHERE login = ? AND id != ?', lg, id)) return bad(res, 'Bu login band');
        run('UPDATE workers SET login = ? WHERE id = ?', lg, id);
      }
      if (b.reset_password) { out.password = genPass(); run('UPDATE workers SET pass_hash = ? WHERE id = ?', hashPass(out.password), id); run('DELETE FROM tokens WHERE worker_id = ?', id); }
      if (b.approve_device && w.pending_device) {
        run('UPDATE workers SET device_id = pending_device, device_model = pending_model, pending_device = NULL, pending_model = NULL WHERE id = ?', id);
        run('DELETE FROM tokens WHERE worker_id = ?', id);
      }
      if (b.reject_device) run('UPDATE workers SET pending_device = NULL, pending_model = NULL WHERE id = ?', id);
      if (b.unbind_device) { run('UPDATE workers SET device_id = NULL, device_model = NULL WHERE id = ?', id); run('DELETE FROM tokens WHERE worker_id = ?', id); }
      return json(res, 200, { ...workerOut(one('SELECT * FROM workers WHERE id = ?', id)), ...out });
    }
    if (m === 'DELETE') {
      const used = one('SELECT COUNT(*) n FROM points WHERE worker_id = ?', id).n;
      if (used) return bad(res, 'Bu montajchining kuzatuv tarixi bor. O\'chirish o\'rniga bloklang.');
      run('DELETE FROM workers WHERE id = ?', id);
      return json(res, 200, { ok: true });
    }
  }

  // saqlangan joylar
  if (p === '/api/places' && m === 'GET') return json(res, 200, getPlaces());
  if (p === '/api/places' && m === 'POST') {
    const f = placeFields(await body(req));
    if (!f.name) return bad(res, 'Joy nomini yozing');
    if (f.lat == null || f.lng == null) return bad(res, 'Joylashuv tanlanmagan');
    const r = run('INSERT INTO places(name, lat, lng, r, quiet, created_at) VALUES(?, ?, ?, ?, ?, ?)', f.name, f.lat, f.lng, f.r ?? 100, f.quiet ?? 0, Date.now());
    return json(res, 200, one('SELECT * FROM places WHERE id = ?', r.lastInsertRowid));
  }
  mm = p.match(/^\/api\/places\/(\d+)$/);
  if (mm) {
    const id = +mm[1];
    if (!one('SELECT 1 FROM places WHERE id = ?', id)) return bad(res, 'Topilmadi', 404);
    if (m === 'PATCH') {
      const f = placeFields(await body(req));
      if ('name' in f && !f.name) return bad(res, 'Joy nomini yozing');
      if (('lat' in f && f.lat == null) || ('lng' in f && f.lng == null)) return bad(res, 'Joylashuv noto\'g\'ri');
      const keys = Object.keys(f);
      if (keys.length) run(`UPDATE places SET ${keys.map((k) => k + ' = ?').join(', ')} WHERE id = ?`, ...keys.map((k) => f[k]), id);
      return json(res, 200, one('SELECT * FROM places WHERE id = ?', id));
    }
    if (m === 'DELETE') { run('DELETE FROM places WHERE id = ?', id); return json(res, 200, { ok: true }); }
  }

  if (p === '/api/report') {
    const q = url.searchParams;
    const to = DAY_RE.test(q.get('to')) ? q.get('to') : dayKey();
    const from = DAY_RE.test(q.get('from')) ? q.get('from') : addDays(to, -6);
    const r = report(from, to);
    if (q.get('format') === 'csv') {
      const h = (ms) => comma((ms / 3600000).toFixed(1));
      const rows = [['Montajchi', 'Ish kunlari', 'Signal kelmagan kun', "Yurgan yo'li (km)", "Yo'lda (soat)", 'Bir joyda turgan (soat)',
        'Uzoq turgan, 15+ daq (soat)','Qizil (60+ daq, marta)', 'Sariq (marta)', "GPS o'chiq (daq)", "GPS o'chirilgan (marta)", "Ma'lumot yo'q (daq)"]];
      for (const x of r.rows) rows.push([x.name, x.workdays, x.absent, comma(x.km), h(x.road), h(x.stop), h(x.idle), x.red, x.warn, Math.round(x.gps / 60000), x.gpsCount, Math.round(x.lost / 60000)]);
      return sendCsv(res, `hisobot_${from}_${to}.csv`, rows);
    }
    return json(res, 200, r);
  }

  if (p === '/api/settings') {
    if (m === 'PUT') {
      const b = await body(req), clean = {};
      for (const k of Object.keys(DEFAULTS)) {
        if (!(k in b)) continue;
        if (NUM.has(k)) { const v = num(b[k]); if (v != null && v >= 0 && v <= 100_000) clean[k] = Math.round(v); }
        else if (k === 'work_days') { if (/^[0-6](,[0-6])*$/.test(b[k])) clean[k] = b[k]; }
        else if (/^\d{2}:\d{2}$/.test(b[k])) clean[k] = b[k];
      }
      return json(res, 200, setSettings(clean));
    }
    return json(res, 200, getSettings());
  }
  mm = p.match(/^\/api\/admins\/(-?\d+)$/);
  if (mm && m === 'DELETE') { run('DELETE FROM admins WHERE chat_id = ?', +mm[1]); return json(res, 200, { ok: true }); }

  return bad(res, 'Topilmadi', 404);
}

function serveStatic(req, res, url) {
  let f = path.normalize(path.join(PUB, decodeURIComponent(url.pathname)));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(PUB, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': f.endsWith('.html') ? 'no-cache' : 'max-age=300' });
  fs.createReadStream(f).pipe(res);
}

// Xarita plitkalari server orqali: brauzer OpenStreetMap'ga to'g'ridan-to'g'ri bormaydi (ba'zi brauzer/tarmoqlarda 403 «Access blocked»).
// Diskda 30 kun keshlanadi. Faqat panelga kirgan foydalanuvchi uchun (ochiq proksi bo'lmasligi uchun).
const TILE_DIR = path.join(config.dataDir, 'tiles');
const TILE_TTL = 30 * 86400000;
const tileWait = new Map();
async function tile(req, res, z, x, y) {
  if (!authed(req)) { res.writeHead(401); return res.end(); }
  if (z > 19 || x >= 2 ** z || y >= 2 ** z) { res.writeHead(404); return res.end(); }
  const f = path.join(TILE_DIR, String(z), String(x), y + '.png');
  const send = (buf) => { res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'private, max-age=604800' }); res.end(buf); };
  try { const st = fs.statSync(f); if (Date.now() - st.mtimeMs < TILE_TTL) return send(fs.readFileSync(f)); } catch {}
  const key = `${z}/${x}/${y}`;
  let p = tileWait.get(key);
  if (!p) {
    p = (async () => {
      const r = await fetch(`https://tile.openstreetmap.org/${key}.png`, { headers: { 'user-agent': 'usta-nazorat/1.1 (self-hosted field staff tracker)' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error('OSM ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, buf);
      return buf;
    })().finally(() => tileWait.delete(key));
    tileWait.set(key, p);
  }
  try { send(await p); }
  catch (e) {
    try { return send(fs.readFileSync(f)); } catch {} // eskirgan bo'lsa ham bor nusxa
    res.writeHead(502); res.end();
  }
}

export function startServer() {
  const appBody = bodyLimit(4_000_000);
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
    try {
      if (url.pathname.startsWith('/app/api/')) return await appApi(req, res, url, { json, bad, body: appBody });
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      const tm = url.pathname.match(/^\/tiles\/(\d{1,2})\/(\d{1,7})\/(\d{1,7})\.png$/);
      if (tm) return await tile(req, res, +tm[1], +tm[2], +tm[3]);
      return serveStatic(req, res, url);
    } catch (e) {
      if (e.code === 413 || e.code === 400) return bad(res, e.message, e.code);
      console.error(req.method, url.pathname, e);
      if (!res.headersSent) bad(res, 'Server xatosi', 500);
    }
  });
  srv.listen(config.port, () => console.log(`Panel: http://localhost:${config.port}`));
  return srv;
}
