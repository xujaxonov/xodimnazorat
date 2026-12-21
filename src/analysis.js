// Bir montajchining bir kunini tahlil qilish (sof funksiya, bazaga murojaat qilmaydi).
//
// Montajchi hech narsa bosmaydi: ilova ish vaqtida joylashuvni o'zi yuboradi, server esa kunni bo'laklarga ajratadi:
//   s  bir joyda turdi (5+ daqiqa). Saqlangan joyga to'g'ri kelsa — place {id, name, quiet}
//   r  yo'lda (bir joydan boshqasiga), km bilan
//   g  GPS o'chirilgan (xodim o'zi)
//   n  ma'lumot yo'q (telefon o'chgan, ilova yopilgan, internet+xotira yo'q)
import { parseHM } from './time.js';

const MIN = 60000;
const MIN_STOP = 5 * MIN;      // bundan qisqa to'xtash (svetofor, do'kon oldi) yo'lning bir qismi
const BAD_ACC = 300;           // bundan yomon aniqlikdagi nuqtalar umuman olinmaydi

export function distM(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Bosib o'tilgan yo'l, km. GPS "titrashini" hisobga olmaslik uchun 25 m dan kichik siljishlar yig'iladi. */
export function trackKm(points) {
  let d = 0, anchor = null;
  for (const p of points) {
    if (p.acc != null && p.acc > 80) continue;
    if (!anchor) { anchor = p; continue; }
    const x = distM(anchor, p);
    if (x >= 25) { d += x; anchor = p; }
  }
  return Math.round(d / 100) / 10;
}

/** Nuqtaga eng yaqin saqlangan joy (radiusi ichida) */
export function matchPlace(p, places = []) {
  let best = null, bd = Infinity;
  for (const pl of places) {
    const d = distM(p, pl);
    if (d <= (pl.r || 100) && d < bd) { best = pl; bd = d; }
  }
  return best;
}

/**
 * @param {object} p
 * @param {number} p.day0     kun boshi (mahalliy 00:00, ms)
 * @param {boolean} p.workday
 * @param {Array} p.events    {ts,type}
 * @param {Array} p.points    {ts,lat,lng,acc}
 * @param {Array} p.beats     {ts,gps,battery}
 * @param {Array} p.places    saqlangan joylar {id,name,lat,lng,r,quiet}
 * @param {object} p.settings
 * @param {number} p.now
 */
export function analyzeDay({ day0, workday = true, events = [], points = [], beats = [], places = [], settings: S, now }) {
  const A = day0 + parseHM(S.work_start) * MIN;
  const B = day0 + parseHM(S.work_end) * MIN;
  const end = Math.min(now, B);
  const out = { segs: [], flags: [], stats: emptyStats(), window: { a: A, b: B }, inWindow: workday && now >= A && now < B };
  if (!workday || end <= A) return out;

  const ev = events.filter((e) => e.ts >= A - 30 * MIN && e.ts < end).sort((a, b) => a.ts - b.ts);
  const pts = points.filter((p) => p.ts >= A - 60 * MIN && p.ts <= end && !(p.acc != null && p.acc > BAD_ACC)).sort((a, b) => a.ts - b.ts);
  const bts = beats.filter((b) => b.ts >= A && b.ts <= end).sort((a, b) => a.ts - b.ts);
  const segs = [], flags = out.flags;
  const push = (a, b, t, x = {}) => { a = Math.max(a, A); b = Math.min(b, end); if (b - a >= MIN / 2) segs.push({ a, b, t, ...x }); };

  const anyData = pts.some((p) => p.ts >= A) || bts.length || ev.some((e) => e.ts >= A);
  if (!anyData) {
    if (end - A > (S.lost_grace + 5) * MIN) flags.push({ type: 'absent', a: A, b: end });
    push(A, end, 'n', { cause: 'none' });
    finish(out, segs, S, end, pts);
    return out;
  }

  // 1) GPS o'chiq oraliqlar boshqa hammasidan ustun
  const gps = [];
  let off = null;
  for (const e of ev) {
    if (e.type === 'gps_off' && off == null) off = Math.max(e.ts, A);
    if (e.type === 'gps_on' && off != null) { gps.push({ a: off, b: e.ts }); off = null; }
  }
  if (off != null) gps.push({ a: off, b: end, open: true });
  for (const g of gps) push(g.a, g.b, 'g', { open: !!g.open });

  // 2) Qolgan vaqtni GPS nuqtalari bo'yicha: turdi / yo'lda / ma'lumot yo'q
  let free = [{ a: A, b: end }];
  for (const g of gps) {
    free = free.flatMap((p) => (g.b <= p.a || g.a >= p.b ? [p] : [
      ...(g.a > p.a ? [{ a: p.a, b: g.a }] : []),
      ...(g.b < p.b ? [{ a: g.b, b: p.b }] : []),
    ]));
  }
  for (const f of free) classify(f.a, f.b);

  function lastBeatBefore(t) { let x = null; for (const b of bts) { if (b.ts <= t) x = b; else break; } return x; }
  function hasBeats(a, b) { return bts.some((x) => x.ts > a + MIN && x.ts < b - MIN); }
  function gapCause(a, b) {
    const lb = lastBeatBefore(a + MIN);
    if (ev.some((e) => e.type === 'phone_off' && e.ts >= a - 5 * MIN && e.ts <= b)) return lb && lb.battery != null && lb.battery <= 5 ? 'battery' : 'shutdown';
    if (lb && lb.battery != null && lb.battery <= 5) return 'battery';
    return 'unknown';
  }

  function classify(a, b) {
    const P = pts.filter((p) => p.ts >= a && p.ts <= b);
    const before = pts.filter((p) => p.ts < a && a - p.ts < 15 * MIN).pop();
    if (before) P.unshift({ ...before, ts: a });
    // nuqtalarsiz uzun oraliq => ma'lumot yo'q, agar ilova "tirik" signal yubormagan bo'lsa (bino ichida signal yo'qolishi emas)
    const GAP = Math.max(3, S.lost_grace) * MIN;
    const pushGap = (x, y) => { if (hasBeats(x, y)) return false; push(x, y, 'n', { cause: gapCause(x, y) }); return true; };
    if (!P.length) { if (b - a <= GAP || !pushGap(a, b)) push(a, b, 'r', { km: 0 }); return; }
    const covered = [];
    let cs = a, last = null;
    if (P[0].ts - a > GAP && pushGap(a, P[0].ts)) cs = P[0].ts;
    for (const p of P) {
      if (last && p.ts - last.ts > GAP && !hasBeats(last.ts, p.ts)) {
        covered.push({ a: cs, b: last.ts, P: P.filter((q) => q.ts >= cs && q.ts <= last.ts) });
        pushGap(last.ts, p.ts);
        cs = p.ts;
      }
      last = p;
    }
    if (b - last.ts > GAP && !hasBeats(last.ts, b)) {
      covered.push({ a: cs, b: last.ts, P: P.filter((q) => q.ts >= cs && q.ts <= last.ts) });
      pushGap(last.ts, b);
    } else covered.push({ a: cs, b, P: P.filter((q) => q.ts >= cs) });
    for (const c of covered) stopsIn(c.a, c.b, c.P);
  }

  function stopsIn(a, b, P) {
    if (b - a < MIN / 2) return;
    const R = S.radius_m;
    // a) radius ichida ketma-ket nuqtalar to'plami = to'xtash. Aniqligi past nuqta (bino ichi) to'xtashni bo'lmaydi.
    const raw = [];
    let i = 0;
    while (i < P.length) {
      let j = i, n = 1, c = { lat: P[i].lat, lng: P[i].lng };
      while (j + 1 < P.length) {
        const q = P[j + 1], d = distM(c, q);
        const noisy = q.acc != null && q.acc > R;
        if (d <= R) { j++; n++; c = { lat: c.lat + (q.lat - c.lat) / n, lng: c.lng + (q.lng - c.lng) / n }; }
        else if (noisy && d <= q.acc) j++;
        else break;
      }
      const sa = i === 0 ? a : P[i].ts;
      const next = P[j + 1];
      const sb = next ? Math.max(P[j].ts, next.ts - 2 * MIN) : b;
      raw.push({ a: sa, b: Math.min(sb, b), lat: c.lat, lng: c.lng, n });
      i = j + 1;
    }
    // b) bir joyning o'zida GPS bir lahzaga "sakrasa" (oraliqda 5 daqiqagacha begona nuqtalar), ikki bo'lakni qo'shamiz
    const merged = [];
    const isStop = (s) => s.b - s.a >= MIN_STOP;
    for (const s of raw) {
      let k = merged.length - 1;
      while (k >= 0 && !isStop(merged[k]) && s.a - merged[k].b <= 5 * MIN) k--;
      const p = merged[k];
      if (p && s.a - p.b <= 5 * MIN && distM(p, s) <= R && (isStop(p) || isStop(s))) {
        const w = p.n + s.n;
        merged.length = k;
        merged.push({ a: p.a, b: s.b, lat: (p.lat * p.n + s.lat * s.n) / w, lng: (p.lng * p.n + s.lng * s.n) / w, n: w });
      } else merged.push(s);
    }
    const stops = merged.filter((s) => s.b - s.a >= MIN_STOP);
    let cur = a;
    const road = (x, y) => push(x, y, 'r', { km: trackKm(P.filter((p) => p.ts >= x - MIN && p.ts <= y + MIN)) });
    for (const s of stops) {
      if (s.a > cur) road(cur, s.a);
      const pl = matchPlace(s, places);
      push(Math.max(s.a, cur), s.b, 's', { lat: s.lat, lng: s.lng, ...(pl ? { place: { id: pl.id, name: pl.name, quiet: !!pl.quiet } } : {}) });
      cur = Math.max(cur, s.b);
    }
    if (cur < b) road(cur, b);
  }

  // Soxta GPS
  for (const e of ev) if (e.type === 'mock' && e.ts >= A) flags.push({ type: 'mock', a: e.ts, b: e.ts });

  finish(out, segs, S, end, pts);
  return out;
}

function emptyStats() {
  return { first: null, worked: 0, road: 0, stop: 0, stops: 0, idle: 0, red: 0, warn: 0, gps: 0, lost: 0, km: 0 };
}

function finish(out, segs, S, end, pts) {
  segs.sort((x, y) => x.a - y.a);
  const flags = out.flags;
  const A = out.window.a;
  for (const s of segs) {
    s.d = s.b - s.a;
    const ongoing = s.b >= end && out.inWindow;
    if (s.t === 's' && !s.place?.quiet && s.d >= S.stop_warn * MIN) {
      s.flag = s.d >= S.stop_min * MIN ? 'bad' : 'warn';
      flags.push({ type: 'stop', level: s.flag, a: s.a, b: s.b, lat: s.lat, lng: s.lng, ongoing, place: s.place?.name });
    }
    if (s.t === 'g' && s.d >= S.gps_grace * MIN) { s.flag = 'bad'; flags.push({ type: 'gps', a: s.a, b: s.b, ongoing }); }
    if (s.t === 'n' && s.cause === 'unknown' && s.d >= S.lost_grace * MIN) { s.flag = 'bad'; flags.push({ type: 'lost', a: s.a, b: s.b, ongoing }); }
  }
  const sum = (t, f = () => true) => segs.filter((s) => s.t === t && f(s)).reduce((a, s) => a + s.d, 0);
  const firstPt = pts.find((p) => p.ts >= A - 15 * MIN);
  Object.assign(out.stats, {
    first: firstPt ? Math.max(firstPt.ts, A) : null,
    worked: Math.max(0, end - A),
    road: sum('r'),
    stop: sum('s'),
    stops: segs.filter((s) => s.t === 's' && !s.place?.quiet).length,
    idle: sum('s', (s) => !!s.flag),
    red: segs.filter((s) => s.t === 's' && s.flag === 'bad').length,
    warn: segs.filter((s) => s.t === 's' && s.flag === 'warn').length,
    gps: sum('g'),
    lost: sum('n', (s) => s.cause === 'unknown' || s.cause === 'none'),
    km: trackKm(pts.filter((p) => p.ts >= A && p.ts <= end)),
  });
  out.segs = segs;
  flags.sort((x, y) => x.a - y.a);
}
