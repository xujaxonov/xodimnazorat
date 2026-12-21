// Koordinatadan manzil: OpenStreetMap Nominatim (bepul, kalitsiz). Faqat koordinata yuboriladi, ism yoki boshqa ma'lumot emas.
// Qoidasi: sekundiga ko'pi bilan 1 so'rov. Natija bazada keshlanadi (≈50 m katakcha), bir joy qayta so'ralmaydi.
import { one, run } from './db.js';

const enabled = () => process.env.GEOCODE !== '0';
const STEP = 2000; // 1/2000 daraja ≈ 55 m (kenglik) × 43 m (uzunlik, Samarqandda)
export const geoKey = (lat, lng) => `${(Math.round(lat * STEP) / STEP).toFixed(4)},${(Math.round(lng * STEP) / STEP).toFixed(4)}`;

/** Keshdagi manzil; yo'q bo'lsa undefined (va navbatga qo'yiladi). */
export function addrOf(lat, lng) {
  const k = geoKey(lat, lng);
  const r = one('SELECT addr FROM geo WHERE key = ?', k);
  if (r) return r.addr || null;
  want(k, lat, lng);
  return undefined;
}

const queue = new Map();
let busy = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function want(k, lat, lng) {
  if (!enabled() || queue.has(k) || queue.size > 2000) return;
  queue.set(k, { lat, lng });
  pump();
}
export const pending = () => queue.size;

async function pump() {
  if (busy) return;
  busy = true;
  try {
    while (queue.size) {
      const [k, p] = queue.entries().next().value;
      try {
        const addr = await reverse(p.lat, p.lng);
        run('INSERT OR REPLACE INTO geo(key, addr, ts) VALUES(?, ?, ?)', k, addr, Date.now());
        queue.delete(k);
      } catch (e) {
        console.error('manzil:', e.message);
        queue.delete(k);
        await sleep(30000); // internet yo'q yoki cheklov: biroz kutamiz, keyingi so'rovda qayta urinadi
      }
      await sleep(1100);
    }
  } finally { busy = false; }
}

async function nominatim(lat, lng, zoom) {
  const u = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}&zoom=${zoom}&addressdetails=1&accept-language=uz,ru`;
  const r = await fetch(u, { headers: { 'user-agent': 'usta-nazorat/1.1 (self-hosted field staff tracker)' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

async function reverse(lat, lng) {
  const j = await nominatim(lat, lng, 18);
  if (specific(j)) return formatAddr(j);
  // nomsiz ko'cha: eng yaqin katta ko'cha yoki mahalla bo'yicha «… atrofida»
  for (const z of [16, 14]) {
    await sleep(1100);
    const k = await nominatim(lat, lng, z);
    if (specific(k)) return formatAddr(k) + ' atrofida';
  }
  return formatAddr(j);
}

const specific = (j) => { const a = j?.address || {}; return !!(a.road || a.pedestrian || a.footway || a.residential || a.neighbourhood || a.quarter || a.suburb || a.hamlet || a.village || (j?.name && j.name.length)); };

/** Nominatim javobidan qisqa, o'qiladigan manzil: «Nur do'koni, Registon ko'chasi 14» */
export function formatAddr(j) {
  const a = j?.address || {};
  const road = a.road || a.pedestrian || a.footway || a.residential || a.path;
  const street = road ? road + (a.house_number ? ' ' + a.house_number : '') : null;
  const area = a.neighbourhood || a.quarter || a.suburb || a.hamlet || a.village || a.city_district;
  const town = a.city || a.town || a.village || a.county;
  const name = j?.name && j.name !== road && j.name !== area ? j.name : null;
  const parts = [name, street || area];
  if (town && !/samar/i.test(town) && !parts.includes(town)) parts.push(town);
  const s = parts.filter(Boolean).join(', ');
  return (s || String(j?.display_name || '').split(',').slice(0, 2).join(',').trim()).slice(0, 90);
}
