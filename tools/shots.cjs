// Panel skrinshotlari: node tools/shots.cjs [port] [chiqish_papka]
const path = require('path');
const puppeteer = require(path.join(process.env.USERPROFILE, 'songgi-tong', 'node_modules', 'puppeteer-core'));
const port = process.argv[2] || 8091;
const out = process.argv[3] || path.join(__dirname, '..', '.impeccable', 'review');
require('fs').mkdirSync(out, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const U = `http://localhost:${port}/`;

(async () => {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => m.type() === 'error' && !/401/.test(m.text()) && errs.push('console: ' + m.text()));
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(U, { waitUntil: 'networkidle2' });
  await p.screenshot({ path: path.join(out, '0-login.png') });
  await p.type('#pw', 'demo');
  await p.click('#loginForm button');
  await p.waitForSelector('.wr', { timeout: 15000 });
  await wait(+process.env.GEOWAIT || 3500);
  await p.screenshot({ path: path.join(out, 'desktop.png') });
  await (await p.$$('.wr'))[0].click(); await wait(2500);
  await p.screenshot({ path: path.join(out, '1-tanlangan.png') });
  const li = await p.$('#trip li[data-i]:nth-child(4)'); if (li) { await li.click(); await wait(1500); await p.screenshot({ path: path.join(out, '1-bekat.png') }); }
  await p.click('#prev'); await wait(1200); await p.click('#prev'); await wait(3000);
  await p.screenshot({ path: path.join(out, '1-kecha.png') });
  const nb = await p.$('[data-name]');
  if (nb) { await nb.click(); await wait(1500); await p.screenshot({ path: path.join(out, '3-nom-berish.png') }); await p.keyboard.press('Escape'); }
  for (const v of ['ustalar', 'joylar', 'hisobot', 'sozlamalar']) {
    await p.goto(U + '#' + v, { waitUntil: 'networkidle2' });
    await wait(2500);
    await p.screenshot({ path: path.join(out, `2-${v}.png`), fullPage: true });
  }
  await p.goto(U + '#ustalar', { waitUntil: 'networkidle2' }); await wait(1500);
  await p.click('#wlist tr[data-id]'); await wait(800);
  await p.screenshot({ path: path.join(out, '3-usta.png') });
  await p.setViewport({ width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 });
  await p.goto(U + '#xarita', { waitUntil: 'networkidle2' }); await p.reload({ waitUntil: 'networkidle2' }); await wait(3000);
  await p.screenshot({ path: path.join(out, 'mobile.png') });
  await (await p.$$('.wr'))[0].click(); await wait(2500);
  await p.screenshot({ path: path.join(out, 'mobile-kun.png') });
  await p.goto(U + '#ustalar', { waitUntil: 'networkidle2' }); await wait(2000);
  await p.screenshot({ path: path.join(out, 'mobile-ustalar.png'), fullPage: true });
  console.log('mobil kenglik', await p.evaluate(() => document.documentElement.scrollWidth));
  console.log(errs.length ? errs.join('\n') : 'xato yo\'q');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
