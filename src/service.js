// Panel, ilova API va kuzatuvchi umumiy foydalanadigan mantiq.
import { all, one, getSettings, getPlaces } from './db.js';
import { analyzeDay } from './analysis.js';
import { addrOf } from './geocode.js';
import { dayKey, dayStart, dayEnd, weekday, addDays } from './time.js';

export const flagKey = (wid, f) => `${wid}|${f.type}|${Math.floor(f.a / 60000)}`;

export function isWorkday(key, s = getSettings()) {
  return String(s.work_days).split(',').map(Number).includes(weekday(key));
}

export function deviceStatus(wid) {
  const r = one('SELECT ts, data FROM device_status WHERE worker_id = ?', wid);
  if (!r) return null;
  try { return { ts: r.ts, ...JSON.parse(r.data) }; } catch { return null; }
}

/** To'xtash joyining nomi: saqlangan joy yoki ko'cha manzili */
export const placeName = (s) => s.place?.name || s.addr || null;

export function workerDay(w, key, now = Date.now(), s = getSettings(), places = getPlaces(), { addr = true } = {}) {
  const a = dayStart(key), b = dayEnd(key);
  const end = Math.min(now, b);
  const q = (sql) => all(sql, w.id, a - 3600000, Math.min(b, end + 1));
  const events = q('SELECT ts, type FROM events WHERE worker_id = ? AND ts >= ? AND ts < ? ORDER BY ts');
  const points = q('SELECT ts, lat, lng, acc FROM points WHERE worker_id = ? AND ts >= ? AND ts < ? ORDER BY ts');
  const beats = q('SELECT ts, gps, battery FROM beats WHERE worker_id = ? AND ts >= ? AND ts < ? ORDER BY ts');
  const existed = w.created_at < b;
  const r = analyzeDay({ day0: a, workday: isWorkday(key, s) && existed, events, points, beats, places, settings: s, now: end });

  let geoWait = 0;
  if (addr) {
    for (const g of r.segs) {
      if (g.t !== 's' || g.place) continue;
      g.addr = addrOf(g.lat, g.lng);
      if (g.addr === undefined) { g.addr = null; geoWait++; }
    }
  }
  for (const f of r.flags) {
    f.key = flagKey(w.id, f);
    if (f.type === 'stop') f.addr = r.segs.find((g) => g.a === f.a && g.t === 's')?.addr ?? null;
  }
  const last = one('SELECT ts, lat, lng, acc FROM points WHERE worker_id = ? AND ts >= ? AND ts <= ? ORDER BY ts DESC LIMIT 1', w.id, a, end);
  const beat = one('SELECT ts, gps, battery FROM beats WHERE worker_id = ? AND ts >= ? AND ts <= ? ORDER BY ts DESC LIMIT 1', w.id, a, end);
  return {
    id: w.id, name: w.name, phone: w.phone, status: w.status,
    app: !!w.device_id, pendingDevice: !!w.pending_device,
    segs: r.segs, flags: r.flags, stats: r.stats, inWindow: r.inWindow,
    last, beat, geoWait,
  };
}

export const activeWorkers = () => all("SELECT * FROM workers WHERE status = 'active' ORDER BY name");

export function buildDay(key = dayKey(), now = Date.now(), opts) {
  const s = getSettings();
  const places = getPlaces();
  const workers = activeWorkers().map((w) => workerDay(w, key, now, s, places, opts));
  return { date: key, now: Math.min(now, dayEnd(key)), today: dayKey(now), settings: s, places, workers, workday: isWorkday(key, s) };
}

export function track(wid, key) {
  return all('SELECT ts, lat, lng FROM points WHERE worker_id = ? AND ts >= ? AND ts < ? AND (acc IS NULL OR acc <= 300) ORDER BY ts', wid, dayStart(key), dayEnd(key));
}

export function report(from, to, now = Date.now()) {
  const s = getSettings();
  const places = getPlaces();
  const days = [];
  for (let k = from; k <= to && days.length < 92; k = addDays(k, 1)) days.push(k);
  const W = all('SELECT * FROM workers ORDER BY name');
  const rows = new Map(W.map((w) => [w.id, {
    id: w.id, name: w.name, status: w.status, workdays: 0, absent: 0,
    worked: 0, road: 0, stop: 0, idle: 0, red: 0, warn: 0, gps: 0, gpsCount: 0, lost: 0, km: 0, _first: [],
  }]));
  for (const k of days) {
    if (dayStart(k) > now) break;
    const work = isWorkday(k, s);
    for (const w of W) {
      const row = rows.get(w.id);
      const d = workerDay(w, k, now, s, places, { addr: false });
      if (work && w.created_at < dayEnd(k)) row.workdays++;
      const st = d.stats;
      for (const x of ['worked', 'road', 'stop', 'idle', 'red', 'warn', 'gps', 'lost', 'km']) row[x] += st[x];
      if (st.first != null) row._first.push(st.first - dayStart(k));
      for (const f of d.flags) {
        if (f.type === 'absent') row.absent++;
        if (f.type === 'gps') row.gpsCount++;
      }
    }
  }
  const out = [...rows.values()].filter((r) => r.status === 'active' || r.worked > 0).map(({ _first, ...r }) => ({
    ...r,
    km: Math.round(r.km * 10) / 10,
    avgFirst: _first.length ? Math.round(_first.reduce((a, b) => a + b, 0) / _first.length) : null,
  }));
  return { from, to, days: days.length, rows: out };
}
