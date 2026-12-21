import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeDay, distM, trackKm } from '../src/analysis.js';
import { formatAddr } from '../src/geocode.js';

const S = { work_start: '09:00', work_end: '18:00', stop_warn: 15, stop_min: 60, radius_m: 100, gps_grace: 2, lost_grace: 5 };
const D = Date.parse('2026-12-15T00:00:00+05:00');
const T = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return D + (h * 60 + m) * 60000; };
const A = { lat: 39.6542, lng: 66.9597 };
const Bp = { lat: 39.6700, lng: 66.9900 };
const stay = (p, a, b, every = 2) => { const out = []; for (let t = T(a); t <= T(b); t += every * 60000) out.push({ ts: t, lat: p.lat + 0.00003, lng: p.lng }); return out; };
const move = (p, q, a, b) => { const out = [], n = 30; for (let i = 1; i < n; i++) { const f = i / n; out.push({ ts: T(a) + (T(b) - T(a)) * f, lat: p.lat + (q.lat - p.lat) * f, lng: p.lng + (q.lng - p.lng) * f }); } return out; };
const beatsEvery = (a, b, battery = 80) => { const out = []; for (let t = T(a); t <= T(b); t += 60000) out.push({ ts: t, gps: 1, battery }); return out; };
const run = (x) => analyzeDay({ day0: D, settings: S, now: T('18:30'), ...x });
const mins = (s) => Math.round(s.d / 60000);

test('masofa va yo\'l uzunligi', () => {
  assert.ok(Math.abs(distM({ lat: 39, lng: 66 }, { lat: 40, lng: 66 }) - 111195) < 200);
  const km = trackKm(move(A, Bp, '09:00', '09:30'));
  assert.ok(km > 2.5 && km < 3.6, 'km ' + km);
  assert.equal(trackKm(stay(A, '09:00', '12:00')), 0, 'joyida turish yo\'l emas');
});

test('kun: turdi → yo\'lda → turdi; sariq va qizil; yo\'l km bilan', () => {
  const zigzag = [];
  for (let t = T('14:10'), i = 0; t <= T('18:00'); t += 120000, i++) zigzag.push({ ts: t, lat: A.lat + (i % 2) * 0.01, lng: A.lng });
  const points = [
    ...stay(A, '09:00', '09:20'),                                        // 20 daq: sariq
    ...move(A, Bp, '09:20', '09:50'), ...stay(Bp, '09:50', '11:30'),     // 100 daq: qizil
    ...move(Bp, A, '11:30', '11:45'), ...stay(A, '11:45', '11:55'),     // 10 daq: oddiy
    ...move(A, Bp, '11:55', '12:10'), ...stay(Bp, '12:10', '13:50'),
    ...move(Bp, A, '13:50', '14:10'), ...zigzag,                          // harakatda
  ];
  const r = run({ points });
  const stops = r.segs.filter((s) => s.t === 's');
  assert.deepEqual(stops.map((s) => s.flag ?? '-'), ['warn', 'bad', '-', 'bad']);
  assert.ok(Math.abs(mins(stops[1]) - 100) <= 3, 'qizil ' + mins(stops[1]));
  const road = r.segs.find((s) => s.t === 'r' && s.a >= T('09:15') && s.a < T('09:40'));
  assert.ok(road && road.km > 2.5 && road.km < 3.6, 'yo\'l km ' + road?.km);
  assert.equal(r.stats.red, 2);
  assert.equal(r.stats.warn, 1);
  assert.equal(r.stats.worked, 9 * 3600000);
  // kun bo'shliqsiz qoplangan
  for (let i = 1; i < r.segs.length; i++) assert.ok(r.segs[i].a >= r.segs[i - 1].b - 1000, 'ustma-ust ' + i);
});

test('saqlangan joy: nomi chiqadi, «tinch» joyda uzoq turish belgilanmaydi', () => {
  const places = [{ id: 1, name: 'Ofis', lat: A.lat, lng: A.lng, r: 120, quiet: 1 }, { id: 2, name: 'Mijoz', lat: Bp.lat, lng: Bp.lng, r: 100, quiet: 0 }];
  const points = [...stay(A, '09:00', '10:30'), ...move(A, Bp, '10:30', '10:50'), ...stay(Bp, '10:50', '12:00')];
  const r = run({ points, places, now: T('12:00') });
  const [s1, s2] = r.segs.filter((s) => s.t === 's');
  assert.equal(s1.place.name, 'Ofis');
  assert.equal(s1.flag, undefined);
  assert.equal(s2.place.name, 'Mijoz');
  assert.equal(s2.flag, 'bad');
  assert.equal(r.stats.stops, 1, 'ofis hisoblanmaydi');
});

test('bino ichida GPS sakrashi to\'xtashni bo\'lib tashlamaydi', () => {
  const pts = stay(A, '10:00', '11:30');
  pts.splice(10, 0, { ts: T('10:19'), lat: A.lat + 0.0025, lng: A.lng, acc: 350 }); // juda yomon: tashlanadi
  pts.splice(25, 0, { ts: T('10:49'), lat: A.lat + 0.0017, lng: A.lng, acc: 220 }); // yomon, lekin aniqligi ichida
  pts.splice(40, 0, { ts: T('11:15'), lat: A.lat + 0.0013, lng: A.lng, acc: 20 });  // bir lahza "sakrash"
  const r = run({ points: pts, now: T('11:30'), settings: { ...S, work_start: '10:00' } });
  const stops = r.segs.filter((s) => s.t === 's');
  assert.equal(stops.length, 1, JSON.stringify(r.segs.map((s) => [s.t, mins(s)])));
  assert.ok(mins(stops[0]) >= 88);
});

test('GPS o\'chirilsa g bo\'lagi va belgi', () => {
  const events = [{ ts: T('10:30'), type: 'gps_off' }, { ts: T('10:50'), type: 'gps_on' }];
  const r = run({ events, points: stay(Bp, '09:00', '18:00'), now: T('12:00') });
  const g = r.segs.find((s) => s.t === 'g');
  assert.equal(g.d, 20 * 60000);
  assert.ok(r.flags.find((f) => f.type === 'gps'));
  assert.equal(r.stats.gps, 20 * 60000);
});

test('signal yo\'q, lekin ilova tirik bo\'lsa uzilish emas; tirik signal ham bo\'lmasa kuzatuv uzildi', () => {
  const pts = [...stay(A, '09:00', '10:00'), ...stay(A, '11:00', '12:00')];
  const withBeats = run({ points: pts, beats: beatsEvery('09:00', '12:00'), now: T('12:00') });
  assert.equal(withBeats.flags.some((f) => f.type === 'lost'), false);
  const noBeats = run({ points: pts, beats: [...beatsEvery('09:00', '10:00'), ...beatsEvery('11:00', '12:00')], now: T('12:00') });
  const lost = noBeats.flags.find((f) => f.type === 'lost');
  assert.ok(lost);
  assert.ok(Math.abs((lost.b - lost.a) / 60000 - 60) <= 1);
});

test('batareya tugagan bo\'lsa uzilish belgilanmaydi', () => {
  const pts = [...stay(A, '09:00', '10:00'), ...stay(A, '11:00', '12:00')];
  const beats = [...beatsEvery('09:00', '10:00', 4), ...beatsEvery('11:00', '12:00', 30)];
  const r = run({ points: pts, beats, events: [{ ts: T('10:01'), type: 'phone_off' }], now: T('12:00') });
  assert.equal(r.flags.some((f) => f.type === 'lost'), false);
  assert.equal(r.segs.find((s) => s.t === 'n').cause, 'battery');
});

test('kun bo\'yi ma\'lumot yo\'q: signal kelmadi', () => {
  const r = run({ now: T('11:00') });
  assert.ok(r.flags.find((f) => f.type === 'absent'));
});

test('ish vaqtidan oldin va dam olish kunida hech narsa yo\'q', () => {
  assert.equal(run({ now: T('08:00'), points: stay(A, '07:00', '08:00') }).segs.length, 0);
  assert.equal(run({ workday: false, points: stay(A, '09:00', '12:00') }).segs.length, 0);
});

test('hozir davom etayotgan to\'xtash oxirigacha cho\'ziladi', () => {
  const r = run({ points: [...move(Bp, A, '09:00', '09:20'), ...stay(A, '09:20', '10:58')], beats: beatsEvery('09:00', '11:00'), now: T('11:00') });
  const last = r.segs[r.segs.length - 1];
  assert.equal(last.t, 's');
  assert.equal(last.b, T('11:00'));
  assert.equal(r.flags.find((f) => f.type === 'stop').ongoing, true);
});

test('manzil matni', () => {
  assert.equal(formatAddr({ name: "Nur do'koni", address: { road: "Registon ko'chasi", house_number: '14', city: 'Samarqand' } }), "Nur do'koni, Registon ko'chasi 14");
  assert.equal(formatAddr({ address: { neighbourhood: 'Sattepo', city: 'Samarqand' } }), 'Sattepo');
  assert.equal(formatAddr({ address: { road: 'Katta yo\'l', town: "Bulung'ur" } }), "Katta yo'l, Bulung'ur");
});
