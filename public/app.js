'use strict';
{
// ================= yordamchilar =================
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MIN = 60000;
const fHM = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Tashkent' });
const hm = (ts) => (ts == null ? '—' : fHM.format(ts));
const dur = (ms) => { const m = Math.max(0, Math.round(ms / MIN)); return m < 60 ? m + ' daq' : Math.floor(m / 60) + ' soat' + (m % 60 ? ' ' + (m % 60) + ' daq' : ''); };
const durS = (ms) => { const m = Math.max(0, Math.round(ms / MIN)); return m < 60 ? m + ' daq' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' soat'; };
const hrs = (ms) => (ms / 3600000).toFixed(1).replace('.', ',');
const km = (x) => String(x).replace('.', ',');
const dayStart = (k) => Date.parse(k + 'T00:00:00+05:00');
const addDays = (k, n) => { const d = new Date(k + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const OY = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const HAFTA = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const dname = (k) => { const d = new Date(k + 'T12:00:00Z'); return `${d.getUTCDate()}-${OY[d.getUTCMonth()]}, ${HAFTA[d.getUTCDay()]}`; };
const dshort = (k) => { const d = new Date(k + 'T12:00:00Z'); return `${d.getUTCDate()}-${OY[d.getUTCMonth()]}`; };
const ago = (ts) => { if (!ts) return 'hech qachon'; const m = Math.round((Date.now() - ts) / MIN); if (m < 2) return 'hozirgina'; if (m < 60) return m + ' daq oldin'; if (m < 1440) return Math.floor(m / 60) + ' soat oldin'; return Math.floor(m / 1440) + ' kun oldin'; };
const first = (n) => String(n).split(' ')[0];
const ini = (n) => String(n).split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
const store = {
  get(k, d) { try { const v = localStorage.getItem('un.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('un.' + k, JSON.stringify(v)); } catch {} },
};
const mobile = () => matchMedia('(max-width: 820px)').matches;

// lucide.dev ikonkalari (ISC litsenziya), bir xil 2px chiziq
const ICONS = {
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  sliders: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
};
const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

async function api(path, opts = {}) {
  const r = await fetch('/api' + path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: opts.body ? { 'content-type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (r.status === 401 && path !== '/login') { showLogin(); throw new Error('Kirish kerak'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Xato: ' + r.status);
  return j;
}

let toastT;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Bekor qilish</button>' : ''}`;
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), undo ? 6000 : 3200);
}
const fail = (e) => { if (e.message !== 'Kirish kerak') toast(e.message); };

const CAUSE = { battery: 'batareya tugagan', shutdown: 'telefon o\'chirilgan', unknown: 'ilova yopilgan yoki telefon/internet o\'chiq', none: 'kun bo\'yi signal yo\'q' };
const placeOf = (g) => g.place?.name || g.addr || null;
const coord = (g) => `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}`;
const segCls = (g) => (g.t === 's' ? (g.flag === 'bad' ? 'x' : g.flag === 'warn' ? 'w' : g.place?.quiet ? 'f' : 's') : g.t);
const wpCls = (g) => (g.flag === 'bad' ? 'bad' : g.flag === 'warn' ? 'warn' : g.place?.quiet ? 'quiet' : '');

// ================= holat =================
const S = { me: null, today: null, date: null, day: null, sel: null, q: '', timers: [], maps: [], dmaps: [], workers: null, places: null, rep: store.get('rep', 'week'), geoTries: 0 };
const view = $('#view');

new MutationObserver(() => {
  for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
    let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent.replace(' ↓', '') || '';
  }
}).observe(document.body, { childList: true, subtree: true });

// ================= xarita =================
const tiles = () => L.tileLayer('/tiles/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap', maxZoom: 19 });
function mkMap(el, list = S.maps) {
  if (!window.L) { el.innerHTML = '<p class="empty">Xarita yuklanmadi (internetni tekshiring).</p>'; return null; }
  const m = L.map(el, { zoomControl: true }).setView([39.6542, 66.9597], 13);
  tiles().addTo(m);
  list.push(m);
  return m;
}
const dropMaps = (list) => { while (list.length) { try { list.pop().remove(); } catch {} } };
const placeCircles = (layer, places) => {
  for (const p of places || []) L.circle([p.lat, p.lng], { radius: p.r, color: '#3d7bf7', weight: 2, fillColor: '#3d7bf7', fillOpacity: 0.12 }).bindTooltip(esc(p.name)).addTo(layer);
};
// asosiy fon xaritasi: bir marta yaratiladi
let G = null;
function ground() {
  if (G || !window.L) return G;
  const m = L.map('ground', { zoomControl: false, attributionControl: true }).setView([39.6542, 66.9597], 13);
  tiles().addTo(m);
  L.control.zoom({ position: 'bottomright' }).addTo(m);
  G = { m, layer: L.layerGroup().addTo(m), route: L.layerGroup().addTo(m), pins: new Map(), wps: new Map() };
  m.on('zoomend', () => { if (S.day && $('#wl')) drawPins(); });
  return G;
}
/** Xaritani oynalar egallamagan joyga sig'dirish */
function fitTo(latlngs, maxZoom = 16) {
  if (!G || !latlngs.length) return;
  const rtOpen = !!S.sel;
  const opt = mobile()
    ? { paddingTopLeft: [30, 80], paddingBottomRight: [60, Math.round(innerHeight * (rtOpen ? 0.9 : 0.46) + 96)] }
    : { paddingTopLeft: [420, 100], paddingBottomRight: [rtOpen ? 450 : 40, 40] };
  G.m.fitBounds(L.latLngBounds(latlngs), { ...opt, maxZoom });
}

// ================= chekka oyna =================
$('#drawerX').innerHTML = ic('x');
function openDrawer(html, mount) {
  $('#dbody').innerHTML = html;
  $('#drawer').hidden = false;
  document.body.style.overflow = 'hidden';
  mount?.($('#dbody'));
  setTimeout(() => $('#dbody').querySelector('input,select,textarea,button')?.focus(), 30);
}
function closeDrawer() {
  $('#drawer').hidden = true;
  document.body.style.overflow = '';
  dropMaps(S.dmaps);
  $('#dbody').innerHTML = '';
}
$('#drawerX').onclick = closeDrawer;
$('#drawer').addEventListener('click', (e) => { if (e.target.id === 'drawer') closeDrawer(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!$('#drawer').hidden) closeDrawer(); else if (S.sel && $('#rt')) selectWorker(null); return; }
  if (!$('#prev') || e.target.closest?.('input,textarea,select') || !$('#drawer').hidden) return;
  if (e.key === 'ArrowLeft') $('#prev').click();
  if (e.key === 'ArrowRight' && !$('#next').disabled) $('#next').click();
});

// ================= kirish =================
function showLogin() {
  $('#app').hidden = true; $('#login').hidden = false;
  document.body.classList.add('page');
  S.timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); S.timers = [];
  setTimeout(() => $('#pw').focus(), 30);
}
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('#loginErr').textContent = '';
  try { await api('/login', { body: { password: $('#pw').value } }); $('#pw').value = ''; boot(); }
  catch (er) { $('#loginErr').textContent = er.message; }
});

const NAV = [['xarita', 'Xarita', 'map'], ['ustalar', 'Ustalar', 'users'], ['joylar', 'Joylar', 'pin'], ['hisobot', 'Hisobot', 'chart'], ['sozlamalar', 'Sozlamalar', 'sliders']];
$('#nav').innerHTML = NAV.map(([k, t, i]) => `<a href="#${k}" data-v="${k}">${ic(i, 's')}<span>${t}</span>${k === 'ustalar' ? '<span class="dot" id="pendingDot" hidden></span>' : ''}</a>`).join('');

async function boot() {
  try { S.me = await api('/me'); } catch { return; }
  S.today = S.me.today; S.date ??= S.today;
  $('#login').hidden = true; $('#app').hidden = false;
  const bn = $('#botBanner');
  if (S.me.demo) { bn.innerHTML = ic('info', 's') + '<span>Namuna<span class="bx"> rejimi: ma\'lumotlar to\'qima</span></span>'; bn.hidden = false; }
  else if (!S.me.bot) { bn.innerHTML = ic('alert', 's') + '<span>Bot<span class="bx"> ulanmagan</span></span>'; bn.hidden = false; }
  else bn.hidden = true;
  refreshWorkers();
  route();
}
async function refreshWorkers() {
  try { S.workers = await api('/workers'); $('#pendingDot').hidden = !S.workers.some((w) => w.pending_device); } catch {}
}

// ================= marshrut =================
const VIEWS = { xarita: viewMap, ustalar: viewWorkers, joylar: viewPlaces, hisobot: viewReport, sozlamalar: viewSettings };
function route() {
  let v = location.hash.slice(1);
  if (v === 'bugun') v = 'xarita';
  if (!VIEWS[v]) v = 'xarita';
  $$('#nav a').forEach((a) => { const on = a.dataset.v === v; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  S.timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); S.timers = [];
  dropMaps(S.maps);
  $('#tip').hidden = true;
  document.body.classList.toggle('page', v !== 'xarita');
  window.scrollTo(0, 0);
  VIEWS[v]().catch(fail);
}
addEventListener('hashchange', route);

// ================= XARITA (bosh sahifa) =================
function statusOf(w, d) {
  const last = w.segs[w.segs.length - 1];
  const isToday = d.date === d.today;
  if (isToday && w.inWindow) {
    if (!last) return { t: 'Hali signal yo\'q', cls: 'off' };
    if (last.t === 'g') return { t: `GPS o'chiq, ${dur(last.d)}`, bad: true, cls: 'red', eta: "GPS o'chiq" };
    if (last.t === 'n') return { t: `Signal yo'q, ${dur(last.d)}`, bad: true, cls: 'red', eta: "Signal yo'q" };
    if (last.t === 's') {
      const cls = last.flag === 'bad' ? 'red' : last.flag === 'warn' ? 'or' : last.place?.quiet ? 'blue' : '';
      return { t: `Turibdi ${dur(last.d)}${placeOf(last) ? ' · ' + placeOf(last) : ''}`, bad: last.flag === 'bad', warn: last.flag === 'warn', cls, eta: durS(last.d) };
    }
    return { t: "Yo'lda", cls: '', eta: "Yo'lda", moving: true };
  }
  if (w.flags.some((f) => f.type === 'absent')) return { t: 'Signal kelmadi', bad: true, cls: 'red' };
  if (!w.segs.length) return { t: d.workday ? (isToday ? 'Ish vaqti boshlanmagan' : 'Ma\'lumot yo\'q') : 'Dam olish kuni', cls: 'off' };
  return { t: `${w.stats.stops} joyda to'xtadi${w.stats.idle ? ' · ' + dur(w.stats.idle) + ' uzoq' : ''}`, cls: w.stats.red || w.stats.gps || w.stats.lost ? 'red' : w.stats.idle ? 'or' : '', eta: km(w.stats.km) + ' km' };
}
const nowRank = (w, d) => { if (w.flags.some((f) => f.type === 'absent')) return 0; const last = w.segs[w.segs.length - 1]; if (d.date !== d.today || !w.inWindow || !last) return 4; if (last.t === 'g' || last.t === 'n') return 0; if (last.t === 's' && last.flag === 'bad') return 1; if (last.t === 's' && last.flag === 'warn') return 2; return 3; };
/** Hozir signal bormi: ro'yxatdagi holat bilan bir xil mezon */
const isLive = (w, d) => { const last = w.segs[w.segs.length - 1]; return d.date === d.today && w.inWindow && !!w.last && Date.now() - w.last.ts < 15 * MIN && !(last && (last.t === 'g' || last.t === 'n')); };
const badness = (w) => w.stats.idle / MIN + (w.stats.gps / MIN) * 3 + (w.stats.lost / MIN) * 2 + (w.flags.some((f) => f.type === 'absent') ? 600 : 0) + (w.flags.some((f) => f.type === 'mock') ? 120 : 0);

async function viewMap() {
  ground();
  setTimeout(() => G?.m.invalidateSize(), 0);
  view.innerHTML = `
  <aside class="side l sheet" aria-label="Ustalar">
    <div class="hd">
      <div class="datebar">
        <button class="b ic s ghost" id="prev" aria-label="Oldingi kun" title="Oldingi kun (←)">${ic('left')}</button>
        <button class="b s ghost d" id="dname" title="Sana tanlash"></button>
        <input type="date" id="dpick" aria-label="Sana tanlash" tabindex="-1">
        <button class="b ic s ghost" id="next" aria-label="Keyingi kun" title="Keyingi kun (→)">${ic('right')}</button>
      </div>
      <div class="sum" id="sum"></div>
      <div class="search">${ic('search', 's')}<input id="q" type="search" placeholder="Usta qidirish" aria-label="Usta qidirish" value="${esc(S.q)}"></div>
    </div>
    <div class="bd"><ul class="wl" id="wl"></ul></div>
  </aside>
  <aside class="side rt sheet off" id="rt" aria-label="Kun tartibi">
    <div class="hd" id="dhead"></div>
    <div class="bd"><ol class="trip" id="trip"></ol></div>
  </aside>`;
  const go = (k) => { S.date = k > S.today ? S.today : k; S.track = null; S.fitted = false; loadDay(); };
  $('#prev').onclick = () => go(addDays(S.date, -1));
  $('#next').onclick = () => go(addDays(S.date, 1));
  $('#dname').onclick = () => { const p = $('#dpick'); try { p.showPicker(); } catch { p.focus(); } };
  $('#dpick').onchange = (e) => e.target.value && go(e.target.value);
  $('#q').oninput = (e) => { S.q = e.target.value.trim().toLowerCase(); renderList(); };
  $('#wl').onclick = (e) => { const b = e.target.closest('.wr'); if (b) selectWorker(+b.dataset.id === S.sel ? null : +b.dataset.id); };
  tooltip($('#wl'));
  S.fitted = false;
  if (S.sel) $('#rt').classList.remove('off');
  await loadDay();
  S.timers.push(setInterval(() => { if (S.date === S.today && !document.hidden) loadDay(true); }, 60000));
}

async function loadDay(silent) {
  try {
    const d = await api('/day?date=' + S.date);
    if (!$('#wl')) return; // boshqa sahifaga o'tib ketilgan
    S.today = d.today; S.day = d;
    renderHead(); renderList(); drawPins();
    if (S.sel) await renderDetail(!silent);
    const wait = d.workers.reduce((a, w) => a + w.geoWait, 0);
    if (wait && S.geoTries < 40 && $('#wl')) { S.geoTries++; S.timers.push(setTimeout(() => $('#wl') && loadDay(true), wait > 10 ? 6000 : 3000)); }
    else if (!wait) S.geoTries = 0;
  } catch (e) { fail(e); }
}

function range(d) {
  const ds = dayStart(d.date);
  const [h0, m0] = d.settings.work_start.split(':').map(Number), [h1, m1] = d.settings.work_end.split(':').map(Number);
  return { A: ds + (h0 * 60 + m0) * MIN, B: ds + (h1 * 60 + m1) * MIN };
}

function renderHead() {
  const d = S.day, isToday = d.date === d.today;
  $('#dname').innerHTML = `${ic('calendar', 's')}${isToday ? 'Bugun, ' : ''}${esc(dname(d.date))}`;
  $('#dpick').value = d.date; $('#dpick').max = d.today;
  $('#next').disabled = d.date >= d.today;
  const W = d.workers;
  const attn = W.filter((w) => statusOf(w, d).bad).length;
  const live = W.filter((w) => isLive(w, d)).length;
  const kmAll = W.reduce((a, w) => a + w.stats.km, 0);
  const chips = [];
  if (!d.workday) chips.push('<span class="chip">Dam olish kuni</span>');
  else {
    if (isToday) chips.push(`<span class="chip ${live === W.length ? 'ok' : live ? '' : 'red'}"><i></i>${live}/${W.length} signal beryapti</span>`);
    chips.push(`<span class="chip">${Math.round(kmAll)} km</span>`);
    if (attn) chips.push(`<span class="chip red">${attn} diqqat</span>`);
  }
  $('#sum').innerHTML = chips.join('');
}

function renderList() {
  const d = S.day; if (!d || !$('#wl')) return;
  const { A, B } = range(d);
  const P = (t) => (((Math.min(Math.max(t, A), B) - A) / (B - A)) * 100).toFixed(2) + '%';
  const isToday = d.date === d.today;
  const W = d.workers.filter((w) => !S.q || w.name.toLowerCase().includes(S.q)).sort((a, b) => nowRank(a, d) - nowRank(b, d) || badness(b) - badness(a) || a.name.localeCompare(b.name));
  $('#wl').innerHTML = W.length ? W.map((w) => {
    const st = statusOf(w, d);
    const live = isLive(w, d);
    return `<li><button class="wr${w.id === S.sel ? ' sel' : ''}" data-id="${w.id}" aria-pressed="${w.id === S.sel}">
      <span class="av ${st.cls || ''}">${esc(ini(w.name))}${live ? '<i class="live" title="Signal bor"></i>' : ''}</span>
      <span class="nm">${esc(w.name)}</span>
      <span class="rt">${w.segs.length ? km(w.stats.km) + ' km' : ''}</span>
      <span class="st ${st.bad ? 'r' : st.warn ? 'a' : ''}">${esc(st.t)}</span>
      <span class="bar">${w.segs.map((s, i) => `<span class="sg ${segCls(s)}" data-i="${i}" style="left:${P(s.a)};width:calc(${P(s.b)} - ${P(s.a)})"></span>`).join('')}${isToday && d.now > A && d.now < B ? `<span class="now" style="left:${P(d.now)}"></span>` : ''}</span>
    </button></li>`;
  }).join('') : `<li class="empty">${d.workers.length ? 'Topilmadi.' : 'Hali usta qo\'shilmagan. <a href="#ustalar">Ustalar</a> bo\'limida qo\'shing.'}</li>`;
}

function tooltip(root) {
  const tip = $('#tip');
  const show = (e) => {
    const sg = e.target.closest('.sg');
    if (!sg || !S.day) { tip.hidden = true; return; }
    const w = S.day.workers.find((x) => x.id === +sg.closest('.wr').dataset.id);
    const g = w.segs[+sg.dataset.i];
    tip.innerHTML = `<b>${hm(g.a)}–${hm(g.b)}</b> · ${dur(g.d)}<br>${esc(g.t === 's' ? placeOf(g) || 'To\'xtash' : g.t === 'r' ? "Yo'lda" + (g.km ? ' · ' + km(g.km) + ' km' : '') : g.t === 'g' ? "GPS o'chiq" : "Signal yo'q")}`;
    tip.hidden = false;
    const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 8), y = e.clientY + 18 + tip.offsetHeight > innerHeight ? e.clientY - tip.offsetHeight - 10 : e.clientY + 18;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  root.addEventListener('pointermove', show);
  root.addEventListener('pointerleave', () => (tip.hidden = true));
}

/** Hamma ustalar xaritada: belgi + «taksi» vaqt pufakchasi */
function drawPins() {
  if (!G) return;
  const d = S.day, isToday = d.date === d.today;
  G.layer.clearLayers(); G.pins.clear();
  placeCircles(G.layer, d.places);
  const shown = d.workers.filter((w) => w.last).sort((a, b) => nowRank(a, d) - nowRank(b, d));
  // ekrandagi band joylar: avval hamma belgilar, keyin pufakchalar ularni chetlab o'tadi
  const ptOf = new Map(shown.map((w) => [w.id, G.m.latLngToContainerPoint([w.last.lat, w.last.lng])]));
  const taken = shown.map((w) => { const p = ptOf.get(w.id); return { id: w.id, x1: p.x - 21, y1: p.y - 21, x2: p.x + 21, y2: p.y + 21 }; });
  for (const w of shown) {
    const st = statusOf(w, d);
    const pt = ptOf.get(w.id);
    // pufakcha avval o'ngda, joy bo'lmasa chapda; qizil/to'q sariq hech qachon yashirilmaydi
    const bw = 7.5 * (st.eta || '').length + 20;
    const hit = (r) => taken.some((t) => t.id !== w.id && r.x1 < t.x2 && r.x2 > t.x1 && r.y1 < t.y2 && r.y2 > t.y1);
    const right = { x1: pt.x + 10, y1: pt.y - 34, x2: pt.x + 10 + bw, y2: pt.y - 8 }, left = { x1: pt.x - 10 - bw, y1: pt.y - 34, x2: pt.x - 10, y2: pt.y - 8 };
    const flagged = st.cls === 'red' || st.cls === 'or';
    let side = !hit(right) ? 'r' : !hit(left) ? 'l' : flagged ? 'r' : null;
    if (w.id === S.sel && !side) side = 'r';
    const clash = !side;
    if (side && st.eta) taken.push(side === 'r' ? right : left);
    const sel = w.id === S.sel, dim = S.sel && !sel;
    const etaCls = st.cls === 'red' ? 'red' : st.cls === 'or' ? 'or' : st.moving ? 'y' : '';
    const html = `<div class="pin ${st.cls === 'red' ? 'red' : st.cls === 'or' ? 'or' : st.cls === 'off' ? 'off' : ''}${sel ? ' sel' : ''}${dim ? ' dim' : ''}">${esc(ini(w.name))}${st.eta && !dim && (!clash || w.id === S.sel) ? `<span class="eta ${etaCls}${side === 'l' ? ' l' : ''}">${esc(st.eta)}</span>` : ''}</div>`;
    const mk = L.marker([w.last.lat, w.last.lng], { icon: L.divIcon({ className: '', html, iconSize: [40, 40], iconAnchor: [20, 20] }), zIndexOffset: sel ? 2000 : (5 - nowRank(w, d)) * 100, keyboard: true, title: w.name })
      .bindTooltip(`<b>${esc(w.name)}</b><br>${esc(st.t)}<br><span style="color:#76746f">${isToday ? 'Joylashuv ' + ago(w.last.ts) : 'Oxirgi joy ' + hm(w.last.ts)}</span>`, { direction: 'top', offset: [0, -22] })
      .on('click', () => selectWorker(w.id === S.sel ? null : w.id))
      .addTo(G.layer);
    G.pins.set(w.id, mk);
  }
  if (!S.sel && !S.fitted && shown.length) { fitTo(shown.map((w) => [w.last.lat, w.last.lng]), 15); S.fitted = true; }
}

async function selectWorker(id) {
  S.sel = id;
  $$('.wr', $('#wl')).forEach((r) => { const on = +r.dataset.id === id; r.classList.toggle('sel', on); r.setAttribute('aria-pressed', on); });
  const rt = $('#rt');
  if (!id) {
    rt?.classList.add('off');
    G?.route.clearLayers(); G?.wps.clear();
    drawPins();
    const shown = S.day.workers.filter((w) => w.last);
    if (shown.length) fitTo(shown.map((w) => [w.last.lat, w.last.lng]), 15);
    return;
  }
  rt.classList.remove('off');
  drawPins();
  await renderDetail(true);
}

function focusSeg(i) {
  const w = S.day?.workers.find((x) => x.id === S.sel);
  const g = w?.segs[i];
  if (!g || !G) return;
  $$('#trip li').forEach((li) => li.classList.toggle('on', +li.dataset.i === i));
  G.wps.forEach((mk, k) => mk.getElement()?.querySelector('.wpm')?.classList.toggle('on', k === i));
  const mk = G.wps.get(i);
  const off = mobile() ? [0, innerHeight * 0.25] : [-20, 0];
  if (mk) { G.m.flyTo(G.m.unproject(G.m.project(mk.getLatLng(), 16).add(off), 16), 16, { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.8 }); mk.openTooltip(); if (mobile()) $('#rt').classList.add('off'); return; }
  const pts = (S.track || []).filter((p) => p.ts >= g.a - MIN && p.ts <= g.b + MIN);
  if (pts.length) fitTo(pts.map((p) => [p.lat, p.lng]), 17);
}

async function renderDetail(refit) {
  const d = S.day, w = d.workers.find((x) => x.id === S.sel);
  if (!$('#dhead')) return;
  if (!w) { selectWorker(null); return; }
  const st = statusOf(w, d), s = w.stats;
  const dev = S.workers?.find((x) => x.id === w.id)?.device;
  const batt = w.beat?.battery ?? dev?.battery;
  $('#dhead').innerHTML = `
    <div class="dh">
      <span class="av ${st.cls || ''}">${esc(ini(w.name))}</span>
      <div class="who"><h2>${esc(w.name)}</h2><div class="mute ${st.bad ? 'r' : ''}">${esc(st.t)}</div>
        <div class="mute sm">${batt != null ? `Batareya ${batt}%` : ''}${dev && !phoneReady(dev).ok ? ' · <span class="r">telefon sozlanmagan</span>' : ''}${w.app ? '' : ' · <span class="r">ilovaga kirmagan</span>'}</div></div>
      <button class="b ic s" id="rtx" aria-label="Yopish">${ic('x')}</button>
    </div>
    <div class="stats">
      <div><b>${km(s.km)}</b><span>km</span></div>
      <div><b>${dur(s.road)}</b><span>yo'lda</span></div>
      <div><b>${s.stops}</b><span>to'xtash</span></div>
      <div class="${s.red ? 'red' : s.idle ? 'or' : ''}"><b>${s.idle ? dur(s.idle) : '0'}</b><span>${d.settings.stop_warn}+ daq</span></div>
    </div>
    ${s.gps || s.lost ? `<div class="sum" style="margin-bottom:0">${s.gps ? `<span class="chip red">GPS o'chiq ${dur(s.gps)}</span>` : ''}${s.lost ? `<span class="chip red">Signal yo'q ${dur(s.lost)}</span>` : ''}</div>` : ''}
    <div class="dacts">
      ${w.phone ? `<a class="b s dark" href="tel:${esc(w.phone.replace(/\s/g, ''))}">${ic('phone', 's')}${esc(w.phone)}</a>` : ''}
      <a class="b s" href="/api/day.csv?worker=${w.id}&date=${d.date}" download>${ic('download', 's')}Excel</a>
    </div>`;
  $('#rtx').onclick = () => selectWorker(null);

  let n = 0;
  const num = new Map();
  w.segs.forEach((g, i) => { if (g.t === 's') num.set(i, ++n); });
  const items = w.segs.map((g, i) => {
    if (g.t === 'r') {
      if (g.d < 3 * MIN && !g.km) return '';
      return `<li class="road" data-i="${i}"><time>${hm(g.a)}</time><span class="rail"></span><div class="tx">Yo'lda · ${g.km ? km(g.km) + ' km · ' : ''}${dur(g.d)}</div></li>`;
    }
    if (g.t === 's') {
      const name = placeOf(g) || (g.addr === null ? 'Manzil aniqlanmoqda…' : coord(g));
      return `<li data-i="${i}"><time>${hm(g.a)}</time><span class="rail"><span class="wp ${wpCls(g)}">${num.get(i)}</span></span>
        <div class="tx"><b>${esc(name)}</b><small><span class="chip ${g.flag === 'bad' ? 'red' : g.flag === 'warn' ? 'or' : ''}">${dur(g.d)}</span>${hm(g.a)}–${hm(g.b)}${g.place ? '' : ` · <button class="lnk" data-name="${i}">Nom berish</button>`}</small></div></li>`;
    }
    const bad = g.t === 'g' || g.cause === 'unknown' || g.cause === 'none';
    return `<li class="${bad ? 'bad' : 'road'}" data-i="${i}"><time>${hm(g.a)}</time><span class="rail"><span class="wp gap">!</span></span><div class="tx"><b>${g.t === 'g' ? "GPS o'chirilgan" : "Signal yo'q"}</b><small>${dur(g.d)} · ${g.t === 'g' ? "bu vaqtda qayerdaligi noma'lum" : esc(CAUSE[g.cause] || '')}</small></div></li>`;
  }).filter(Boolean);
  for (const f of w.flags) if (f.type === 'mock') items.push(`<li class="bad"><time>${hm(f.a)}</time><span class="rail"><span class="wp gap">!</span></span><div class="tx"><b>Soxta GPS dasturi</b><small>Joylashuvni aldash dasturi aniqlandi</small></div></li>`);
  $('#trip').innerHTML = items.join('') || `<li class="empty" style="display:block">Bu kunda ma'lumot yo'q.</li>`;
  $('#trip').onclick = (e) => {
    const nb = e.target.closest('[data-name]');
    if (nb) { const g = w.segs[+nb.dataset.name]; return placeDrawer({ lat: g.lat, lng: g.lng, name: g.addr || '', r: 100, quiet: 0 }, () => loadDay(true)); }
    const li = e.target.closest('li[data-i]'); if (li) focusSeg(+li.dataset.i);
  };

  if (!G) return;
  if (refit || !S.track || S.trackFor !== w.id + d.date || d.date === d.today) {
    try { S.track = await api(`/track?worker=${w.id}&date=${d.date}`); S.trackFor = w.id + d.date; } catch (e) { return fail(e); }
  }
  if (S.sel !== w.id) return;
  G.route.clearLayers(); G.wps.clear();
  const { A } = range(d);
  const ll = S.track.filter((p) => p.ts >= A - 15 * MIN).map((p) => [p.lat, p.lng]);
  if (ll.length > 1) {
    L.polyline(ll, { color: '#ffffff', weight: 11, opacity: 1, lineJoin: 'round', lineCap: 'round' }).addTo(G.route);
    L.polyline(ll, { color: '#21201f', weight: 6, opacity: 0.9, lineJoin: 'round', lineCap: 'round' }).addTo(G.route);
    L.marker(ll[0], { icon: L.divIcon({ className: '', html: '<div class="start"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }) }).bindTooltip('Kun boshi ' + hm(S.track.find((p) => p.ts >= A - 15 * MIN)?.ts), { direction: 'top' }).addTo(G.route);
  }
  w.segs.forEach((g, i) => {
    if (g.t !== 's') return;
    const mk = L.marker([g.lat, g.lng], { icon: L.divIcon({ className: '', html: `<div class="wpm ${wpCls(g)}">${num.get(i)}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] }), zIndexOffset: g.flag ? 600 : 300 })
      .bindTooltip(`<b>${num.get(i)}. ${esc(placeOf(g) || coord(g))}</b><br>${hm(g.a)}–${hm(g.b)} · ${dur(g.d)}`, { direction: 'top', offset: [0, -14] })
      .on('click', () => { if (mobile()) $('#rt').classList.remove('off'); focusSeg(i); $(`#trip li[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); })
      .addTo(G.route);
    G.wps.set(i, mk);
  });
  if (refit) {
    const pts = ll.length ? ll : w.last ? [[w.last.lat, w.last.lng]] : [];
    if (pts.length) fitTo(pts, 16);
  }
}

// ================= JOYLAR =================
function parseCoords(s) {
  s = String(s || '');
  let m = s.match(/pt=(-?\d+\.\d+),(-?\d+\.\d+)/); if (m) return [+m[2], +m[1]];
  m = s.match(/(-?\d{1,2}\.\d{3,})\s*[, ]\s*(-?\d{1,3}\.\d{3,})/); if (m) return [+m[1], +m[2]];
  return null;
}

function mapPicker(el, list, lat, lng, r, onPick) {
  const m = mkMap(el, list);
  let c = null;
  const set = (a, b, move, rad) => {
    if (!m) return;
    if (rad != null) r = rad;
    if (c) { c.setLatLng([a, b]); c.setRadius(r); } else c = L.circle([a, b], { radius: r, color: '#3d7bf7', weight: 2, fillOpacity: 0.15 }).addTo(m);
    if (move) m.setView([a, b], 16);
  };
  if (m) {
    setTimeout(() => m.invalidateSize(), 60);
    if (lat != null && lat !== '') set(+lat, +lng, true);
    m.on('click', (e) => { set(e.latlng.lat, e.latlng.lng); onPick(e.latlng.lat, e.latlng.lng); });
  }
  return set;
}

async function viewPlaces() {
  view.innerHTML = `<div class="ph"><div><h1>Joylar</h1><p>Joyga nom bersangiz, kun tartibida ko'cha manzili o'rniga shu nom chiqadi. «Tinch joy»da (ofis, ombor) uzoq turish ogohlantirish hisoblanmaydi.</p></div>
    <button class="b p" id="addP">${ic('plus', 's')}Joy qo'shish</button></div>
    <div class="cols"><div class="card" id="plist"></div><div class="stick"><div class="map" id="pmap"></div></div></div>`;
  const m = mkMap($('#pmap'));
  const layer = m && L.layerGroup().addTo(m);
  const load = async () => {
    S.places = await api('/places');
    const P = S.places;
    $('#plist').innerHTML = P.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Nomi</th><th>Radius</th><th>Uzoq turish</th></tr></thead><tbody>${P.map((p) => `
      <tr class="click" data-id="${p.id}" tabindex="0"><td><b>${esc(p.name)}</b><div class="mute sm">${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</div></td><td>${p.r} m</td><td>${p.quiet ? '<span class="chip" style="background:var(--blue-soft);color:var(--blue)">Tinch joy</span>' : '<span class="chip">Belgilanadi</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="empty">Hali joy qo\'shilmagan. Avval ofisni qo\'shing va «Tinch joy» deb belgilang.</p>';
    if (!m) return;
    layer.clearLayers();
    placeCircles(layer, P);
    if (P.length) m.fitBounds(L.latLngBounds(P.map((p) => [p.lat, p.lng])).pad(0.3), { maxZoom: 15 });
    setTimeout(() => m.invalidateSize(), 50);
  };
  const open = (id) => placeDrawer(id ? S.places.find((p) => p.id === id) : { r: 100, quiet: 0 }, load);
  $('#plist').onclick = (e) => { const r = e.target.closest('tr[data-id]'); if (r) open(+r.dataset.id); };
  $('#plist').onkeydown = (e) => { if (e.key === 'Enter') { const r = e.target.closest('tr[data-id]'); if (r) open(+r.dataset.id); } };
  $('#addP').onclick = () => open(null);
  await load();
}

function placeDrawer(p, after) {
  const id = p.id;
  openDrawer(`<h2>${id ? esc(p.name) : 'Joyga nom berish'}</h2>
    <p class="lead">${id ? 'Nomi, radiusi yoki joyini o\'zgartiring.' : 'Xaritaga bosib joyni belgilang yoki koordinata / xarita havolasini qo\'ying.'}</p>
    <form id="pf">
      <label for="p_name">Nomi</label><input id="p_name" required maxlength="80" value="${esc(p.name || '')}" placeholder="Masalan: Ofis, Ombor, «Nur» do'koni">
      <div class="row2">
        <div><label for="p_coord">Koordinata</label><input id="p_coord" value="${p.lat != null ? p.lat.toFixed(6) + ', ' + p.lng.toFixed(6) : ''}" placeholder="39.654200, 66.959700"></div>
        <div><label for="p_r">Radius, m</label><input id="p_r" type="number" min="30" max="2000" value="${p.r || 100}"></div>
      </div>
      <div class="pick" id="ppick"></div>
      <label class="chk" style="margin-top:14px"><input type="checkbox" id="p_quiet" ${p.quiet ? 'checked' : ''}> Tinch joy: bu yerda uzoq turish normal (ofis, ombor)</label>
      <div class="acts"><button class="b p" type="submit">Saqlash</button>${id ? '<button class="b red" type="button" id="pdel">O\'chirish</button>' : ''}<button class="b" type="button" id="pclose">Yopish</button></div>
    </form>`, (el) => {
    const set = mapPicker($('#ppick', el), S.dmaps, p.lat, p.lng, p.r || 100, (a, b) => { $('#p_coord', el).value = a.toFixed(6) + ', ' + b.toFixed(6); });
    $('#p_coord', el).onchange = (e) => { const c = parseCoords(e.target.value); if (c) { set(c[0], c[1], true); e.target.value = c[0].toFixed(6) + ', ' + c[1].toFixed(6); } };
    $('#p_r', el).oninput = (e) => { const c = parseCoords($('#p_coord', el).value); if (c && +e.target.value >= 30) set(c[0], c[1], false, +e.target.value); };
    $('#pclose', el).onclick = closeDrawer;
    $('#pf', el).onsubmit = async (e) => {
      e.preventDefault();
      const c = parseCoords($('#p_coord', el).value);
      if (!c) return toast('Xaritada joyni belgilang');
      try {
        await api(id ? '/places/' + id : '/places', { method: id ? 'PATCH' : 'POST', body: { name: $('#p_name', el).value, lat: c[0], lng: c[1], r: $('#p_r', el).value, quiet: $('#p_quiet', el).checked } });
        closeDrawer(); toast('Saqlandi'); after?.();
      } catch (er) { fail(er); }
    };
    $('#pdel', el)?.addEventListener('click', async () => {
      try { await api('/places/' + id, { method: 'DELETE' }); closeDrawer(); toast('O\'chirildi'); after?.(); } catch (er) { fail(er); }
    });
  });
}

// ================= USTALAR =================
function phoneReady(dev) {
  if (!dev) return { ok: false, items: [] };
  const items = [
    ['GPS yoqilgan', dev.gps], ['Joylashuvga ruxsat', dev.perm], ['«Har doim ruxsat» (fon)', dev.bg],
    ['Batareya tejash o\'chirilgan', !dev.battery_opt], ['Bildirishnomalar', dev.notif], ['Avtozapusk (qo\'lda tasdiqlangan)', dev.autostart],
  ];
  return { ok: items.every((x) => x[1]), items };
}

async function viewWorkers() {
  view.innerHTML = `<div class="ph"><div><h1>Ustalar</h1><p>Ustani qo'shing — tizim login va parol beradi. Ilovani telefoniga o'rnatib, bir marta kirasiz. Keyin usta hech narsa bosmaydi.</p></div>
      <div class="tools">${S.me.apk ? `<a class="b" href="/montajchi.apk" download>${ic('download', 's')}Ilova (APK)</a>` : ''}<button class="b p" id="addW">${ic('plus', 's')}Usta qo'shish</button></div></div>
    <div id="pend"></div><div class="card" id="wlist"></div>
    <div class="info"><b>Telefonni tayyorlash (bir marta, 5 daqiqa)</b><ol>
      <li>APK ni o'rnating, login va parol bilan kiring, rozilik matnini usta bilan birga o'qing.</li>
      <li>«Telefon tayyormi?» ekranidagi hamma qator yashil bo'lsin: joylashuvga <b>«Har doim ruxsat»</b>, batareya tejash o'chirilgan, avtozapusk yoqilgan.</li>
      <li>Xiaomi/Redmi: Xavfsizlik → Avtozapusk; Tecno/Infinix: Phone Master → Avtozapusk; Honor: Batareya → Ilovalarni ishga tushirish → qo'lda.</li>
      <li>Shu yerda telefon holati «Tayyor» ekanini tekshiring.</li></ol></div>`;
  const load = async () => {
    await refreshWorkers();
    const W = S.workers;
    const pend = W.filter((w) => w.pending_device);
    $('#pend').innerHTML = pend.length ? `<div class="pend">${pend.map((w) => `<div class="card"><h3>${esc(w.name)}: yangi telefon</h3><p class="mute" style="margin-top:6px">${esc(w.pending_model || 'noma\'lum')}${w.device_model ? ` (hozirgi: ${esc(w.device_model)})` : ''}. Tasdiqlansa eski telefon o'chiriladi.</p><div class="btns"><button class="b s p" data-ok="${w.id}">Tasdiqlash</button><button class="b s" data-no="${w.id}">Rad etish</button></div></div>`).join('')}</div>` : '';
    $('#wlist').innerHTML = W.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Usta</th><th>Login</th><th>Telefon</th><th>Holat</th><th>Oxirgi signal</th></tr></thead><tbody>${W.map((w) => {
      const r = phoneReady(w.device);
      return `<tr class="click" data-id="${w.id}" tabindex="0"><td><div style="display:flex;align-items:center;gap:12px"><span class="av ${w.status === 'blocked' ? 'off' : ''}" style="width:38px;height:38px;font-size:13px">${esc(ini(w.name))}</span><div><b>${esc(w.name)}</b>${w.status === 'blocked' ? ' <span class="chip">Bloklangan</span>' : ''}<div class="mute sm">${esc(w.phone || '')}</div></div></div></td>
      <td><code>${esc(w.login || '')}</code></td>
      <td>${w.device_model ? esc(w.device_model) : '<span class="mute">Kirmagan</span>'}</td>
      <td>${!w.device ? '<span class="mute">—</span>' : r.ok ? '<span class="chip ok">Tayyor</span>' : `<span class="chip red">${r.items.filter((x) => !x[1]).length} muammo</span>`}</td>
      <td>${ago(w.last_seen)}${w.device?.battery != null ? ` · ${w.device.battery}%` : ''}</td></tr>`;
    }).join('')}</tbody></table></div>` : '<p class="empty">Hali usta qo\'shilmagan. «Usta qo\'shish» tugmasini bosing.</p>';
  };
  $('#pend').onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.ok) { await api('/workers/' + b.dataset.ok, { method: 'PATCH', body: { approve_device: true } }); toast('Yangi telefon tasdiqlandi. Usta qayta kirsin.'); }
      if (b.dataset.no) { await api('/workers/' + b.dataset.no, { method: 'PATCH', body: { reject_device: true } }); toast('Rad etildi'); }
      await load();
    } catch (er) { fail(er); }
  };
  const open = (id) => workerDrawer(id ? S.workers.find((w) => w.id === id) : null, load);
  $('#wlist').onclick = (e) => { const r = e.target.closest('tr[data-id]'); if (r) open(+r.dataset.id); };
  $('#wlist').onkeydown = (e) => { if (e.key === 'Enter') { const r = e.target.closest('tr[data-id]'); if (r) open(+r.dataset.id); } };
  $('#addW').onclick = () => open(null);
  await load();
}

function credsBox(w, pass) {
  return `<div class="info" id="creds"><b>Ilovaga kirish ma'lumotlari</b><p style="margin:8px 0 0;font-size:18px">Login: <code>${esc(w.login)}</code><br>Parol: <code>${esc(pass)}</code></p>
    <p class="mute sm" style="margin:8px 0">Parol faqat hozir ko'rinadi. Ustaga bering yoki ilovaga o'zingiz kiriting.</p><button class="b s dark" type="button" id="copyCreds">Nusxalash</button></div>`;
}

function workerDrawer(w, after) {
  const r = phoneReady(w?.device);
  openDrawer(`<h2>${w ? esc(w.name) : 'Yangi usta'}</h2>
    ${w ? `<p class="lead">Login: <code>${esc(w.login || '')}</code> · ${w.device_model ? 'Telefon: ' + esc(w.device_model) : 'Ilovaga hali kirmagan'}${w.consent_at ? ' · rozilik berilgan' : ''}</p>` : '<p class="lead">Saqlangach login va parol chiqadi.</p>'}
    ${w?.device ? `<h3 style="margin-top:18px">Telefon tayyormi?</h3><ul class="ready">${r.items.map(([t, ok]) => `<li class="${ok ? 'ok' : 'no'}">${ic(ok ? 'check' : 'x', 's')} ${t}</li>`).join('')}</ul><p class="mute sm">Yangilangan: ${ago(w.device.ts)}${w.device.version ? ' · ilova ' + esc(w.device.version) : ''}</p>` : ''}
    <div id="credSlot"></div>
    <form id="wf">
      <label for="w_name">Ism familiya</label><input id="w_name" required maxlength="80" value="${esc(w?.name || '')}">
      <div class="row2">
        <div><label for="w_phone">Telefon raqami</label><input id="w_phone" type="tel" maxlength="30" value="${esc(w?.phone || '')}" placeholder="+998 90 123 45 67"></div>
        <div><label for="w_login">Login</label><input id="w_login" maxlength="40" value="${esc(w?.login || '')}" placeholder="avtomatik" autocapitalize="off"></div>
      </div>
      <label for="w_note">Izoh</label><input id="w_note" maxlength="300" value="${esc(w?.note || '')}">
      <div class="acts"><button class="b p" type="submit">${w ? 'Saqlash' : 'Qo\'shish'}</button>
      ${w ? '<button class="b" type="button" id="wpass">Yangi parol</button>' : ''}
      ${w?.device_id ? '<button class="b" type="button" id="wunbind">Telefonni ajratish</button>' : ''}
      ${w ? `<button class="b ${w.status === 'blocked' ? '' : 'red'}" type="button" id="wblock">${w.status === 'blocked' ? 'Faollashtirish' : 'Bloklash'}</button>` : ''}</div>
      ${w ? '<p class="mute sm" style="margin-top:14px">«Telefonni ajratish»dan keyin usta yangi telefondan kira oladi. Bloklangan usta kira olmaydi, tarixi saqlanadi.</p>' : ''}
    </form>`, (el) => {
    const showCreds = (wk, pass) => {
      $('#credSlot', el).innerHTML = credsBox(wk, pass);
      $('#copyCreds', el).onclick = () => navigator.clipboard?.writeText(`Login: ${wk.login}\nParol: ${pass}`).then(() => toast('Nusxalandi'), () => toast('Nusxalab bo\'lmadi'));
    };
    $('#wf', el).onsubmit = async (e) => {
      e.preventDefault();
      const body = { name: $('#w_name', el).value, phone: $('#w_phone', el).value, note: $('#w_note', el).value };
      if ($('#w_login', el).value.trim()) body.login = $('#w_login', el).value.trim();
      try {
        const res = await api(w ? '/workers/' + w.id : '/workers', { method: w ? 'PATCH' : 'POST', body });
        after?.();
        if (!w) { showCreds(res, res.password); $('#wf', el).hidden = true; toast('Usta qo\'shildi'); }
        else { closeDrawer(); toast('Saqlandi'); }
      } catch (er) { fail(er); }
    };
    $('#wpass', el)?.addEventListener('click', async () => {
      try { const res = await api('/workers/' + w.id, { method: 'PATCH', body: { reset_password: true } }); showCreds(res, res.password); toast('Yangi parol yaratildi, eski kirishlar bekor qilindi'); } catch (er) { fail(er); }
    });
    $('#wunbind', el)?.addEventListener('click', async () => {
      try { await api('/workers/' + w.id, { method: 'PATCH', body: { unbind_device: true } }); closeDrawer(); toast('Telefon ajratildi'); after?.(); } catch (er) { fail(er); }
    });
    $('#wblock', el)?.addEventListener('click', async () => {
      try { await api('/workers/' + w.id, { method: 'PATCH', body: { status: w.status === 'blocked' ? 'active' : 'blocked' } }); closeDrawer(); toast(w.status === 'blocked' ? 'Faollashtirildi' : 'Bloklandi'); after?.(); } catch (er) { fail(er); }
    });
  });
}

// ================= HISOBOT =================
function repRange(k) {
  const t = S.today, d = new Date(t + 'T12:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7;
  const mon = addDays(t, -dow);
  const f = t.slice(0, 8) + '01';
  const prevFirst = (() => { const x = new Date(f + 'T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() - 1); return x.toISOString().slice(0, 10); })();
  return { week: [mon, t], lastweek: [addDays(mon, -7), addDays(mon, -1)], month: [f, t], lastmonth: [prevFirst, addDays(f, -1)] }[k] || [addDays(t, -6), t];
}
async function viewReport() {
  const R = { week: 'Shu hafta', lastweek: "O'tgan hafta", month: 'Shu oy', lastmonth: "O'tgan oy" };
  view.innerHTML = `<div class="ph"><div><h1>Hisobot</h1><p id="rlead"></p></div><a class="b" id="csv" href="#">${ic('download', 's')}Excel</a></div>
    <div class="tools" style="margin-bottom:16px"><div class="seg" id="rr">${Object.entries(R).map(([k, v]) => `<button data-r="${k}">${v}</button>`).join('')}</div>
    <input type="date" id="rf" aria-label="Boshlanish" style="width:auto"><span class="mute">—</span><input type="date" id="rt2" aria-label="Tugash" style="width:auto"></div>
    <div class="sum" id="rk" style="margin:0 0 14px"></div>
    <div class="card"><div class="scroll" id="rtab"></div></div>
    <p class="mute sm" style="margin-top:12px">«Uzoq turgan» — ofis kabi tinch joylardan tashqarida 15 daqiqadan uzoq bir joyda turgan vaqt jami. Mijozda uzoq ishlash ham shu yerga tushadi.</p>`;
  let [from, to] = repRange(S.rep);
  let sortK = store.get('repSort3', 'idle'), data = null;
  const COLS = [['name', 'Usta'], ['km', 'Km'], ['road', "Yo'lda"], ['stop', 'Turgan'], ['idle', 'Uzoq turgan'], ['gps', "GPS o'chiq"], ['lost', "Signal yo'q"], ['absent', 'Signal kelmagan kun']];
  const render = () => {
    const rows = [...data.rows].sort((a, b) => sortK === 'name' ? a.name.localeCompare(b.name) : (b[sortK] ?? 0) - (a[sortK] ?? 0));
    const mi = Math.max(1, ...rows.map((r) => r.idle)), mk = Math.max(1, ...rows.map((r) => r.km));
    const tot = (k) => rows.reduce((a, r) => a + (r[k] || 0), 0);
    $('#rlead').textContent = `${dshort(data.from)} — ${dshort(data.to)}, ${data.days} kun.`;
    $('#rk').innerHTML = `<span class="chip">${Math.round(tot('km'))} km yurildi</span><span class="chip">${hrs(tot('idle'))} soat uzoq turilgan</span><span class="chip">${tot('red')} marta 1 soatdan uzoq</span><span class="chip ${tot('gpsCount') ? 'red' : ''}">${tot('gpsCount')} marta GPS o'chirildi</span>`;
    $('#rtab').innerHTML = rows.length ? `<table class="stack"><thead><tr>${COLS.map(([k, t]) => `<th><button data-k="${k}">${t}${sortK === k ? ' ↓' : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>
      <td><b>${esc(r.name)}</b><div class="mute sm">${r.workdays} ish kuni</div></td>
      <td><div class="bar1"><i style="width:${(r.km / mk) * 60}px"></i>${km(r.km)}</div></td>
      <td>${hrs(r.road)} soat</td>
      <td>${hrs(r.stop)} soat</td>
      <td><div class="bar1">${r.idle ? `<i class="${r.red ? 'r' : 'am'}" style="width:${(r.idle / mi) * 70}px"></i>` : ''}${r.idle ? hrs(r.idle) + ' soat' : '0'}</div>${r.red || r.warn ? `<div class="mute sm">${r.red ? `<span class="r">${r.red} marta 1 soat+</span>` : ''}${r.red && r.warn ? ', ' : ''}${r.warn ? r.warn + ' marta 15+' : ''}</div>` : ''}</td>
      <td>${r.gps ? `<span class="r">${dur(r.gps)}</span><div class="mute sm">${r.gpsCount} marta</div>` : '0'}</td>
      <td>${r.lost ? `<span class="r">${dur(r.lost)}</span>` : '0'}</td>
      <td>${r.absent ? `<span class="r">${r.absent} kun</span>` : '0'}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Ma\'lumot yo\'q.</p>';
  };
  const load = async () => {
    $$('#rr button').forEach((b) => b.classList.toggle('on', b.dataset.r === S.rep));
    $('#rf').value = from; $('#rt2').value = to; $('#rt2').max = S.today;
    $('#csv').href = `/api/report?from=${from}&to=${to}&format=csv`;
    $('#rtab').innerHTML = '<p class="empty">Hisoblanmoqda…</p>';
    data = await api(`/report?from=${from}&to=${to}`);
    render();
  };
  $('#rr').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.rep = b.dataset.r; store.set('rep', S.rep); [from, to] = repRange(S.rep); load().catch(fail); };
  const custom = () => { if ($('#rf').value && $('#rt2').value && $('#rf').value <= $('#rt2').value) { from = $('#rf').value; to = $('#rt2').value; S.rep = 'custom'; load().catch(fail); } };
  $('#rf').onchange = custom; $('#rt2').onchange = custom;
  $('#rtab').onclick = (e) => { const b = e.target.closest('th button'); if (!b) return; sortK = b.dataset.k; store.set('repSort3', sortK); render(); };
  await load();
}

// ================= SOZLAMALAR =================
async function viewSettings() {
  const s = await api('/settings');
  S.me = await api('/me');
  const days = String(s.work_days).split(',').filter(Boolean).map(Number);
  const DN = [[1, 'Du'], [2, 'Se'], [3, 'Cho'], [4, 'Pa'], [5, 'Ju'], [6, 'Sha'], [0, 'Ya']];
  const n = (id, label, v, min, max, hint = '') => `<div><label for="${id}">${label}</label><input id="${id}" type="number" min="${min}" max="${max}" value="${v}">${hint ? `<div class="mute sm" style="margin-top:4px">${hint}</div>` : ''}</div>`;
  view.innerHTML = `<div class="ph"><div><h1>Sozlamalar</h1></div></div>
    <div class="cols">
      <form id="sf">
        <div class="card"><h2>Ish vaqti</h2><p class="mute sm" style="margin-top:4px">Kuzatuv faqat shu oraliqda ishlaydi.</p>
          <div class="row2">
            <div><label for="s_ws">Boshlanishi</label><input id="s_ws" type="time" value="${esc(s.work_start)}"></div>
            <div><label for="s_we">Tugashi</label><input id="s_we" type="time" value="${esc(s.work_end)}"></div>
          </div>
          <label>Ish kunlari</label>
          <div class="seg" id="s_days" role="group" aria-label="Ish kunlari">${DN.map(([k, t]) => `<button type="button" data-d="${k}" class="${days.includes(k) ? 'on' : ''}" aria-pressed="${days.includes(k)}">${t}</button>`).join('')}</div>
        </div>
        <div class="card"><h2>Bir joyda turish</h2>
          <div class="row2">
            ${n('s_warn', 'To\'q sariq, daq', s.stop_warn, 5, 240, 'Panel va hisobotda')}
            ${n('s_stop', 'Qizil, daq', s.stop_min, 10, 600, 'Telegram\'ga xabar')}
            ${n('s_rad', 'Radius, m', s.radius_m, 30, 1000, 'Shu doira = bir joy')}
          </div>
          <label class="chk" style="margin-top:14px"><input type="checkbox" id="s_warntg" ${s.warn_tg ? 'checked' : ''}> To'q sariq holatni ham Telegram'ga yuborish</label>
        </div>
        <div class="card"><h2>Signal</h2>
          <div class="row2">
            ${n('s_gg', "GPS o'chirilishiga kechirim, daq", s.gps_grace, 0, 60)}
            ${n('s_lg', 'Signal kelmasa «uzilish», daq', s.lost_grace, 3, 60)}
            <div><label for="s_sum">Kunlik xulosa vaqti</label><input id="s_sum" type="time" value="${esc(s.summary_time)}"></div>
          </div>
          <div class="acts" style="margin-top:18px"><button class="b p" type="submit">Saqlash</button></div>
        </div>
      </form>
      <aside class="stick">
        <div class="card"><h2>Telegram xabarlari</h2>
          <p class="mute" style="margin-top:6px">Rahbar botga <code>/rahbar PAROL</code> yozadi (parol — panel paroli). Shundan so'ng uzoq turish, GPS o'chirilishi, signal uzilishi va kunlik xulosa shu chatga keladi. <code>/holat</code> — kim qayerda.</p>
          <div id="adm" style="margin-top:8px"></div>
          <p class="${S.me.bot ? 'mute' : 'r'} sm" style="margin-top:12px">${S.me.bot ? 'Bot ulangan.' : 'Telegram bot hali ulanmagan — dasturchiga ayting.'}</p>
        </div>
        <div class="card"><h2>Ilova</h2><p class="mute" style="margin-top:6px">${S.me.apk ? '<a href="/montajchi.apk" download>montajchi.apk</a> — shu serverdan yuklab olinadi.' : 'APK serverga hali joylanmagan.'}</p>
          <button class="b" id="logout" style="margin-top:16px">${ic('logout', 's')}Paneldan chiqish</button></div>
      </aside>
    </div>`;
  const adm = () => { $('#adm').innerHTML = S.me.admins.length ? S.me.admins.map((a) => `<div class="adm"><span><b>${esc(a.name || a.chat_id)}</b><br><small class="mute">${ago(a.ts)} ulangan</small></span><button class="b s" data-chat="${a.chat_id}">Uzish</button></div>`).join('') : '<p class="mute sm">Hali hech kim ulanmagan.</p>'; };
  adm();
  $('#s_days').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); };
  $('#adm').onclick = async (e) => { const b = e.target.closest('[data-chat]'); if (!b) return; try { await api('/admins/' + b.dataset.chat, { method: 'DELETE' }); S.me = await api('/me'); adm(); toast('Uzildi'); } catch (er) { fail(er); } };
  $('#logout').onclick = async () => { await api('/logout', { body: {} }).catch(() => {}); showLogin(); };
  $('#sf').onsubmit = async (e) => {
    e.preventDefault();
    const wd = $$('#s_days button.on').map((b) => b.dataset.d).join(',');
    if (!wd) return toast('Kamida bitta ish kunini tanlang');
    const v = (id) => $('#' + id).value;
    try {
      await api('/settings', { method: 'PUT', body: {
        work_start: v('s_ws'), work_end: v('s_we'), work_days: wd,
        stop_warn: v('s_warn'), stop_min: v('s_stop'), radius_m: v('s_rad'), warn_tg: $('#s_warntg').checked ? 1 : 0,
        gps_grace: v('s_gg'), lost_grace: v('s_lg'), summary_time: v('s_sum'),
      } });
      toast('Sozlamalar saqlandi');
    } catch (er) { fail(er); }
  };
}

boot();
}
