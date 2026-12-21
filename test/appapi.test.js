// Ilova API: kirish, telefon bog'lash, sinxronlash; panel: joylar, kun, CSV.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usta-'));
process.env.DB_PATH = path.join(dir, 't.db');
process.env.DATA_DIR = dir;
process.env.BOT_TOKEN = '';
process.env.ADMIN_PASSWORD = 'sir';
process.env.PORT = '0';
process.env.GEOCODE = '0';

const { run, one, all, setSettings } = await import('../src/db.js');
const { hashPass } = await import('../src/appapi.js');
const { startServer } = await import('../src/server.js');

const srv = startServer();
await new Promise((r) => srv.once('listening', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const call = async (p, body, token, method) => {
  const r = await fetch(base + p, { method: method || (body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, ...(await r.json()) };
};

// har kuni 00:00-23:59 ish vaqti, test istalgan soatda ishlashi uchun
setSettings({ work_start: '00:00', work_end: '23:59', work_days: '0,1,2,3,4,5,6' });
run("INSERT INTO workers(name, login, pass_hash, status, created_at) VALUES('Akmal', 'akmal', ?, 'active', ?)", hashPass('123456'), Date.now() - 86400000);

test.after(() => srv.close());

test('kirish va telefon bog\'lash', async () => {
  assert.equal((await call('/app/api/login', { login: 'akmal', password: 'xato', device_id: 'A1' })).status, 401);
  const ok = await call('/app/api/login', { login: 'Akmal', password: '123456', device_id: 'A1', model: 'Redmi' });
  assert.equal(ok.status, 200);
  assert.ok(ok.token);
  assert.equal(one('SELECT device_id FROM workers WHERE id = 1').device_id, 'A1');
  const other = await call('/app/api/login', { login: 'akmal', password: '123456', device_id: 'B2', model: 'Tecno' });
  assert.equal(other.status, 403);
  assert.equal(other.code, 'new_device');
  assert.equal(one('SELECT pending_device FROM workers WHERE id = 1').pending_device, 'B2');
});

test('sinxronlash: nuqtalar, hodisalar, takror yuborish', async () => {
  const { token } = await call('/app/api/login', { login: 'akmal', password: '123456', device_id: 'A1' });
  assert.equal((await call('/app/api/state')).status, 401);
  const c = await call('/app/api/consent', {}, token);
  assert.equal(c.worker.consent, true);
  assert.equal(c.tasks, undefined, 'vazifalar yo\'q');

  const now = Date.now();
  const s = await call('/app/api/sync', {
    points: [{ ts: now - 120000, lat: 39.65, lng: 66.97, acc: 12 }, { ts: now - 60000, lat: 39.651, lng: 66.971, acc: 10 }],
    beats: [{ ts: now - 60000, gps: 1, battery: 77 }],
    events: [{ ts: now - 30000, type: 'gps_off' }, { ts: now - 20000, type: 'gps_on' }, { ts: now, type: 'hack' }],
    status: { gps: true, bg: true, battery_opt: false },
  }, token);
  assert.equal(s.saved, 2);
  assert.equal(all('SELECT * FROM events WHERE worker_id = 1').length, 2, 'noma\'lum hodisa olinmaydi');
  assert.ok(one('SELECT * FROM device_status WHERE worker_id = 1'));
  await call('/app/api/sync', { points: [{ ts: now - 60000, lat: 39.651, lng: 66.971 }] }, token);
  assert.equal(one('SELECT COUNT(*) n FROM points').n, 2);
  // eski vazifa yo'llari endi yo'q
  assert.equal((await call('/app/api/task/1/start', {}, token)).status, 404);
  assert.equal((await call('/app/api/lunch', { action: 'start' }, token)).status, 404);
});

test('ish vaqtidan tashqari nuqtalar saqlanmaydi', async () => {
  setSettings({ work_days: '' + ((new Date().getUTCDay() + 3) % 7) });
  const { token } = await call('/app/api/login', { login: 'akmal', password: '123456', device_id: 'A1' });
  const before = one('SELECT COUNT(*) n FROM points').n;
  const r = await call('/app/api/sync', { points: [{ ts: Date.now() - 1000, lat: 39.7, lng: 66.9 }] }, token);
  assert.equal(r.saved, 0);
  assert.equal(one('SELECT COUNT(*) n FROM points').n, before);
  setSettings({ work_days: '0,1,2,3,4,5,6' });
});

test('panel: joylar, kun va CSV', async () => {
  const lr = await fetch(base + '/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: 'sir' }) });
  const cookie = lr.headers.get('set-cookie').split(';')[0];
  const P = async (p, body, method) => {
    const r = await fetch(base + p, { method: method || (body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, text: await r.clone().text(), ...(r.headers.get('content-type').includes('json') ? await r.json() : {}) };
  };
  assert.equal((await P('/api/places', { name: '', lat: 1, lng: 1 })).status, 400);
  const pl = await P('/api/places', { name: 'Ofis', lat: 39.65, lng: 66.97, r: 150, quiet: true });
  assert.equal(pl.quiet, 1);
  assert.equal((await P('/api/places/' + pl.id, { name: 'Bosh ofis' }, 'PATCH')).name, 'Bosh ofis');
  const day = await P('/api/day');
  assert.equal(day.places.length, 1);
  assert.equal(day.workers.length, 1);
  assert.ok(Array.isArray(day.workers[0].segs));
  const csv = await P('/api/day.csv?worker=1');
  assert.equal(csv.status, 200);
  assert.match(csv.text, /Boshlandi;Tugadi/);
  assert.equal((await P('/api/places/' + pl.id, null, 'DELETE')).ok, true);
  assert.equal(all('SELECT * FROM places').length, 0);
});

test('yangi telefonni tasdiqlash eski tokenni bekor qiladi', async () => {
  const { token } = await call('/app/api/login', { login: 'akmal', password: '123456', device_id: 'A1' });
  run('UPDATE workers SET device_id = pending_device, pending_device = NULL WHERE id = 1');
  assert.equal((await call('/app/api/state', null, token)).status, 401);
  assert.equal((await call('/app/api/login', { login: 'akmal', password: '123456', device_id: 'B2' })).status, 200);
});
