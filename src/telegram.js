import { config } from './config.js';
import { all, run } from './db.js';

export const botEnabled = () => !!config.botToken;

export async function tg(method, params = {}) {
  const r = await fetch(`https://api.telegram.org/bot${config.botToken}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`${method}: ${j.description}`);
  return j.result;
}

export async function fileResponse(fileId) {
  const f = await tg('getFile', { file_id: fileId });
  return fetch(`https://api.telegram.org/file/bot${config.botToken}/${f.file_path}`);
}

export const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export async function send(chatId, text, extra = {}) {
  if (!botEnabled()) return;
  try { return await tg('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra }); }
  catch (e) { console.error('send', chatId, e.message); }
}

export async function sendLoc(chatId, lat, lng) {
  if (!botEnabled() || lat == null) return;
  try { await tg('sendLocation', { chat_id: chatId, latitude: lat, longitude: lng }); }
  catch (e) { console.error('sendLocation', e.message); }
}

export async function notifyAdmins(text, loc) {
  for (const a of all('SELECT chat_id FROM admins')) {
    await send(a.chat_id, text);
    if (loc) await sendLoc(a.chat_id, loc.lat, loc.lng);
  }
}

export const addAdmin = (chatId, name) =>
  run('INSERT INTO admins(chat_id, name, ts) VALUES(?, ?, ?) ON CONFLICT(chat_id) DO UPDATE SET name = excluded.name', chatId, name, Date.now());
