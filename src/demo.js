// Namuna ma'lumotlar bilan alohida bazani to'ldirib, panelni ishga tushiradi (Telegram ulanmaydi).
// Ishlatish: npm run demo  ->  http://localhost:8080  (parol: demo)
// Ilova uchun namuna login: akmal / 111111
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(import.meta.dirname, '..');
const dataDir = path.join(root, 'data', 'demo');
// manzillar keshi saqlanib qoladi: qayta ishga tushirganda OpenStreetMap'dan qayta so'ralmaydi
const geoFile = path.join(root, 'data', 'demo-geo.json');
fs.rmSync(dataDir, { recursive: true, force: true });
fs.mkdirSync(dataDir, { recursive: true });
process.env.DATA_DIR = dataDir;
process.env.DB_PATH = path.join(dataDir, 'demo.db');
process.env.BOT_TOKEN = '';
process.env.DEMO = '1';
process.env.ADMIN_PASSWORD ??= 'demo';
process.env.PORT ??= '8080';

const { run, all, tx } = await import('./db.js');
const { dayKey, addDays, at, weekday } = await import('./time.js');
const { hashPass } = await import('./appapi.js');

let seed = 20261221;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const gauss = (m, s) => m + s * ((rnd() + rnd() + rnd() - 1.5) / 0.5);
const MIN = 60000;

const OFFICE = { lat: 39.6545, lng: 66.9601 };
const STORE = { lat: 39.6890, lng: 66.9188 };
const near = (p, m) => ({ lat: p.lat + gauss(0, m) / 111000, lng: p.lng + gauss(0, m) / 85500 });

// mijozlar (haqiqiy Samarqand koordinatalari atrofida)
const SITES = [
  [39.6618, 66.9887], [39.6551, 66.9742], [39.6718, 66.9364], [39.6496, 66.9611], [39.6702, 66.9503], [39.7103, 67.0102],
  [39.6382, 66.9433], [39.6631, 66.9325], [39.6533, 66.9681], [39.6489, 66.9712], [39.6404, 66.9866], [39.6795, 66.9805],
  [39.6471, 66.9101], [39.6560, 66.9295], [39.6705, 66.9024], [39.6327, 66.9575], [39.6779, 66.9431], [39.6858, 66.9712],
].map(([lat, lng]) => ({ lat, lng }));
// "choyxona" — dangasalar uzoq o'tiradigan joylar
const HANGOUTS = [{ lat: 39.6584, lng: 66.9512 }, { lat: 39.6662, lng: 66.9662 }, { lat: 39.6442, lng: 66.9521 }];

const W = [
  { name: 'Akmal Rahimov', login: 'akmal', phone: '+998 90 555 01 11', model: 'Redmi Note 13', lazy: 0, gps: 0 },
  { name: 'Diyorbek Sobirov', login: 'diyorbek', phone: '+998 91 555 02 22', model: 'Tecno Spark 20', lazy: 0.55, idle: [70, 130], gps: 0.35 },
  { name: 'Sherzod Qodirov', login: 'sherzod', phone: '+998 93 555 03 33', model: 'Samsung A15', lazy: 0.4, idle: [65, 120], gps: 0.1 },
  { name: 'Jasur Tursunov', login: 'jasur', phone: '+998 94 555 04 44', model: 'Redmi 13C', lazy: 0.15, idle: [20, 40], gps: 0 },
  { name: 'Bekzod Aliyev', login: 'bekzod', phone: '+998 97 555 05 55', model: 'Honor X7b', lazy: 0, gps: 0 },
  { name: 'Otabek Normatov', login: 'otabek', phone: '+998 99 555 06 66', model: 'Infinix Hot 40', lazy: 0.3, idle: [40, 75], gps: 0.1, lost: 0.3 },
];

const now = Date.now();
const today = dayKey(now);

tx(() => {
  run('INSERT INTO places(name, lat, lng, r, quiet, created_at) VALUES(?, ?, ?, ?, 1, ?)', 'Ofis', OFFICE.lat, OFFICE.lng, 120, now);
  run('INSERT INTO places(name, lat, lng, r, quiet, created_at) VALUES(?, ?, ?, ?, 1, ?)', 'Ombor', STORE.lat, STORE.lng, 120, now);
  run('INSERT INTO places(name, lat, lng, r, quiet, created_at) VALUES(?, ?, ?, ?, 0, ?)', "Registon mehmonxonasi (doimiy mijoz)", SITES[8].lat, SITES[8].lng, 100, now);
  try {
    for (const g of JSON.parse(fs.readFileSync(geoFile, 'utf8'))) run('INSERT OR IGNORE INTO geo(key, addr, ts) VALUES(?, ?, ?)', g.key, g.addr, g.ts);
  } catch {}

  const ids = W.map((w, i) => Number(run("INSERT INTO workers(name, phone, login, pass_hash, device_id, device_model, status, consent_at, created_at) VALUES(?, ?, ?, ?, ?, ?, 'active', ?, ?)",
    w.name, w.phone, w.login, hashPass(i === 0 ? '111111' : String(200000 + i * 11111)), 'demo-dev-' + i, w.model, now - 30 * 86400000, now - 30 * 86400000).lastInsertRowid));
  // yangi telefon so'rovi namunasi
  run("UPDATE workers SET pending_device = 'demo-new', pending_model = 'Redmi 12' WHERE id = ?", ids[3]);
  for (const [i, id] of ids.entries()) {
    const ok = i !== 1;
    run('INSERT INTO device_status(worker_id, ts, data) VALUES(?, ?, ?)', id, now - 2 * MIN, JSON.stringify({
      gps: true, perm: true, bg: ok, battery_opt: i === 5, notif: true, autostart: ok, battery: 40 + Math.round(rnd() * 55), model: W[i].model, version: '1.1.0',
    }));
  }

  const pt = (wid, ts, p, acc = 8 + rnd() * 12) => { if (ts <= now) run('INSERT OR IGNORE INTO points(worker_id, ts, lat, lng, acc) VALUES(?, ?, ?, ?, ?)', wid, Math.round(ts), p.lat, p.lng, acc); };
  const beat = (wid, ts, gps, batt) => { if (ts <= now) run('INSERT OR IGNORE INTO beats(worker_id, ts, gps, battery) VALUES(?, ?, ?, ?)', wid, Math.round(ts), gps, batt); };
  const ev = (wid, ts, type) => { if (ts <= now) run('INSERT INTO events(worker_id, ts, type) VALUES(?, ?, ?)', wid, Math.round(ts), type); };

  for (let back = 13; back >= 0; back--) {
    const key = addDays(today, -back);
    if (weekday(key) === 0) continue;
    const base = at(key, '00:00');
    const A = base + 9 * 60 * MIN, B = base + 18 * 60 * MIN;

    W.forEach((w, wi) => {
      const wid = ids[wi];
      let t = A - 8 * MIN, pos = near(OFFICE, 2500), batt = 70 + Math.round(rnd() * 30);
      let gpsOn = 1;
      // har daqiqada tirik signal; harakatda har daqiqa nuqta, turganda har 2 daqiqa
      const tickMin = (p, moving) => {
        beat(wid, t, gpsOn, Math.max(1, Math.round(batt)));
        if (gpsOn && (moving || Math.floor((t - A) / MIN) % 2 === 0)) pt(wid, t, near(p, moving ? 15 : 10));
        batt -= 0.09; t += MIN;
      };
      const stay = (mins, p) => { const e = Math.min(B, t + mins * MIN); while (t < e) tickMin(p, false); };
      const travel = (to) => {
        const km = Math.hypot((to.lat - pos.lat) * 111, (to.lng - pos.lng) * 85.5) * 1.3;
        const mins = Math.max(4, Math.round((km / 24) * 60 + 3 + rnd() * 5));
        const from = pos;
        for (let i = 1; i <= mins && t < B; i++) { const f = i / mins; tickMin({ lat: from.lat + (to.lat - from.lat) * f, lng: from.lng + (to.lng - from.lng) * f }, true); }
        pos = to;
      };

      // ertalab: ba'zan uyda qoladi, keyin ofisga
      if (rnd() < w.lazy * 0.6) stay(20 + rnd() * 40, pos);
      travel(near(OFFICE, 20));
      stay(15 + rnd() * 20, pos);
      if (rnd() < 0.25) { travel(near(STORE, 20)); stay(15 + rnd() * 20, pos); }

      let lunched = false;
      for (let k = 0; k < 6 && t < B - 50 * MIN; k++) {
        travel(near(pick(SITES), 15));
        let work = Math.max(30, 60 + gauss(0, 35));
        if (rnd() < w.gps) {
          const part = work * 0.4;
          stay(part, pos);
          const tOff = t; ev(wid, t, 'gps_off'); gpsOn = 0;
          stay(12 + rnd() * 20, pos);
          gpsOn = 1; ev(wid, t, 'gps_on'); work -= (t - tOff) / MIN + part;
        }
        stay(Math.max(10, work), pos);
        if (!lunched && (t - base) / MIN > 12 * 60 + 20) {
          travel(near(pos, 400)); stay(35 + rnd() * 25, pos); lunched = true;
        }
        if (w.lost && rnd() < w.lost / 2) { t += (30 + rnd() * 30) * MIN; batt -= 3; }
        if (rnd() < w.lazy) { travel(near(pick(HANGOUTS), 12)); stay(w.idle[0] + rnd() * (w.idle[1] - w.idle[0]), pos); }
        else if (rnd() < 0.35) { travel(near(pos, 700)); stay(6 + rnd() * 10, pos); }
      }
      if (t < B) travel(near(OFFICE, 20));
      if (t < B) stay((B - t) / MIN, pos);
    });
  }
});

process.on('SIGINT', () => {
  try { fs.writeFileSync(geoFile, JSON.stringify(all('SELECT key, addr, ts FROM geo'))); } catch {}
  process.exit(0);
});
setInterval(() => { try { fs.writeFileSync(geoFile, JSON.stringify(all('SELECT key, addr, ts FROM geo'))); } catch {} }, 60000).unref();

console.log(`Namuna baza tayyor: ${process.env.DB_PATH}\nPanel paroli: ${process.env.ADMIN_PASSWORD}\nIlova: login akmal, parol 111111`);
const { startServer } = await import('./server.js');
startServer();
