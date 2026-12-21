// Har daqiqada: uzoq turish (sariq/qizil), GPS o'chiq, aloqa uzilishi, signal kelmasligi, kunlik xulosa.
import { one, run, getSettings } from './db.js';
import { buildDay, placeName } from './service.js';
import { notifyAdmins, esc } from './telegram.js';
import { dayKey, at, hm, dur } from './time.js';

const MIN = 60000;
const once = (key) => {
  if (one('SELECT 1 FROM notified WHERE key = ?', key)) return false;
  run('INSERT INTO notified(key, ts) VALUES(?, ?)', key, Date.now());
  return true;
};
const where = (f) => (f.place ? ` — <b>${esc(f.place)}</b>` : f.addr ? ` — ${esc(f.addr)}` : '');

export function summaryText(d) {
  const W = d.workers;
  const red = W.reduce((a, w) => a + w.stats.red, 0);
  const gps = W.reduce((a, w) => a + w.flags.filter((f) => f.type === 'gps').length, 0);
  const absent = W.filter((w) => w.flags.some((f) => f.type === 'absent'));
  const lines = W.map((w) => {
    const s = w.stats;
    if (w.flags.some((f) => f.type === 'absent')) return `⚪ ${esc(w.name)}: signal kelmadi`;
    const parts = [`${String(s.km).replace('.', ',')} km`, `${s.stops} joyda to'xtadi`];
    if (s.idle) parts.push(`uzoq turgan ${dur(s.idle)}`);
    if (s.gps) parts.push(`GPS o'chiq ${dur(s.gps)}`);
    if (s.lost) parts.push(`signal yo'q ${dur(s.lost)}`);
    const long = w.segs.filter((g) => g.t === 's' && g.flag === 'bad').map((g) => `   · ${hm(g.a)}–${hm(g.b)} ${dur(g.d)}${placeName(g) ? ', ' + esc(placeName(g)) : ''}`);
    return `${s.red || s.gps || s.lost ? '🔴' : s.idle ? '🟡' : '🟢'} <b>${esc(w.name)}</b>: ${parts.join(', ')}${long.length ? '\n' + long.join('\n') : ''}`;
  });
  return `<b>Kunlik xulosa, ${d.date}</b>\n\n${W.length} montajchi: ${red} marta 1 soatdan uzoq bir joyda turgan, ${gps} marta GPS o'chirilgan` +
    `${absent.length ? `, signal kelmagan: ${absent.map((w) => esc(w.name.split(' ')[0])).join(', ')}` : ''}.\n\n${lines.join('\n')}`;
}

export async function tick(now = Date.now()) {
  const key = dayKey(now);
  const s = getSettings();
  const day = buildDay(key, now);
  const recent = (t) => now - t < 20 * MIN;

  for (const w of day.workers) {
    for (const f of w.flags) {
      if (f.type === 'stop') {
        const k = f.key + '|' + f.level;
        if (!(f.ongoing || recent(f.b))) continue;
        if (f.level === 'bad' && once(k)) {
          await notifyAdmins(`🔴 <b>${esc(w.name)}</b> ${hm(f.a)} dan beri <b>${dur(f.b - f.a)}</b> bir joyda turibdi${where(f)}.`, f);
        } else if (f.level === 'warn' && s.warn_tg && once(k)) {
          await notifyAdmins(`🟡 <b>${esc(w.name)}</b> ${hm(f.a)} dan beri ${dur(f.b - f.a)} bir joyda${where(f)}.`, f);
        }
      } else if (f.type === 'lost' && (f.ongoing || recent(f.b)) && once(f.key)) {
        const beat = w.beat;
        await notifyAdmins(`📵 <b>${esc(w.name)}</b> dan ${hm(f.a)} dan beri ma'lumot kelmayapti (ilova yopilgan, telefon yoki internet o'chgan).${beat?.battery != null ? ` Oxirgi batareya: ${beat.battery}%.` : ''}`);
      } else if (f.type === 'gps' && f.ongoing && now - f.a > 10 * MIN && once(f.key + '|long')) {
        await notifyAdmins(`📵 <b>${esc(w.name)}</b> GPS'i ${hm(f.a)} dan beri o'chiq (${dur(now - f.a)}).`);
      } else if (f.type === 'absent' && once(f.key)) {
        await notifyAdmins(`❗ <b>${esc(w.name)}</b> dan bugun soat ${s.work_start} dan beri hech qanday signal yo'q. Telefon o'chiq yoki ilova ishlamayapti.`);
      }
    }
  }

  // kunlik xulosa
  const sumAt = at(key, s.summary_time);
  if (day.workday && now >= sumAt && now < sumAt + 3 * 3600000 && day.workers.length && once('summary|' + key)) {
    await notifyAdmins(summaryText(day));
  }
  run('DELETE FROM notified WHERE ts < ?', now - 3 * 86400000);
}

export function startMonitor() {
  const loop = async () => {
    try { await tick(); } catch (e) { console.error('monitor', e); }
    setTimeout(loop, MIN);
  };
  setTimeout(loop, 5000);
}
