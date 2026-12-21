// Telegram bot faqat rahbar uchun: ogohlantirishlar, /holat, kunlik xulosa.
// Montajchilar Android ilovadan foydalanadi.
import { tg, send, addAdmin, esc, botEnabled } from './telegram.js';
import { one, run } from './db.js';
import { config } from './config.js';
import { hm, dur } from './time.js';
import { buildDay, placeName } from './service.js';

const MIN = 60000;

export function nowText(w, d) {
  const last = w.segs[w.segs.length - 1];
  if (!w.inWindow) return 'ish vaqti emas';
  if (!last) return 'hali signal yo\'q';
  if (last.t === 'g') return `GPS o'chiq, ${dur(last.d)}`;
  if (last.t === 'n') return `signal yo'q, ${dur(last.d)}`;
  if (last.t === 's') return `${dur(last.d)} dan beri turibdi${placeName(last) ? ': ' + placeName(last) : ''}`;
  return 'yo\'lda';
}

export function statusText(d) {
  const lines = d.workers.map((w) => {
    const last = w.segs[w.segs.length - 1];
    const bad = w.inWindow && last && (last.flag === 'bad' || last.t === 'g' || last.t === 'n');
    const icon = !w.inWindow ? '⚪' : bad ? '🔴' : last?.flag === 'warn' ? '🟡' : '🟢';
    return `${icon} <b>${esc(w.name)}</b> — ${esc(nowText(w, d))}`;
  });
  return `<b>Holat ${hm(Date.now())}</b>\n\n${lines.join('\n') || 'Montajchilar yo\'q'}`;
}

export async function handle(u) {
  const msg = u.message;
  if (!msg || msg.chat.type !== 'private' || !msg.text) return;
  const t = msg.text.trim(), chat = msg.chat.id;
  if (t.startsWith('/rahbar') && !t.startsWith('/rahbar_off')) {
    const pass = t.split(/\s+/)[1];
    if (pass !== config.adminPassword) { await send(chat, 'Parol noto\'g\'ri.'); return; }
    addAdmin(chat, [msg.from.first_name, msg.from.last_name].filter(Boolean).join(' '));
    await tg('deleteMessage', { chat_id: chat, message_id: msg.message_id }).catch(() => {});
    await send(chat, 'Siz rahbar sifatida ulandingiz. Ogohlantirishlar va kunlik xulosa shu chatga keladi.\n\n/holat — hozirgi holat\n/rahbar_off — xabarlarni o\'chirish');
    return;
  }
  const isAdmin = one('SELECT 1 FROM admins WHERE chat_id = ?', chat);
  if (!isAdmin) { await send(chat, 'Bu bot kompaniya rahbari uchun. Ulanish: <code>/rahbar PAROL</code>'); return; }
  if (t === '/rahbar_off') { run('DELETE FROM admins WHERE chat_id = ?', chat); await send(chat, 'Xabarlar o\'chirildi.'); return; }
  if (t === '/holat' || t === '/start') { await send(chat, statusText(buildDay())); return; }
  await send(chat, '/holat — hozirgi holat\n/rahbar_off — xabarlarni o\'chirish');
}

export async function startBot() {
  if (!botEnabled()) { console.log('BOT_TOKEN yo\'q: Telegram xabarlari o\'chiq (panel va ilova ishlayveradi).'); return; }
  const me = await tg('getMe');
  await tg('deleteWebhook', {});
  await tg('setMyCommands', { commands: [{ command: 'holat', description: 'Hozirgi holat' }] }).catch(() => {});
  console.log(`Bot: @${me.username}`);
  let offset = 0;
  for (;;) {
    try {
      const ups = await tg('getUpdates', { offset, timeout: 50, allowed_updates: ['message'] });
      for (const u of ups) {
        offset = u.update_id + 1;
        try { await handle(u); } catch (e) { console.error('update', u.update_id, e); }
      }
    } catch (e) {
      console.error('polling', e.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

export { MIN };
