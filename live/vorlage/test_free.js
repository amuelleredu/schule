const { chromium, devices } = require('playwright');
const fs = require('fs');
const ORIGIN = 'http://127.0.0.1:8080', EMU = 'emu=127.0.0.1:9000', REST = 'http://127.0.0.1:9000', NS = '?ns=musikhlpw-default-rtdb&access_token=owner';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; function check(c, m) { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; }
async function get(p) { return (await fetch(REST + '/' + p + '.json' + NS)).json(); }
(async () => {
  fs.mkdirSync('shots_free', { recursive: true });
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
  const T = await ctx.newPage(); T.on('pageerror', e => errors.push('T ' + e.message)); T.on('dialog', d => d.accept());
  await T.goto(ORIGIN + '/musik/bach/bach_praeludium_p_l1.html?' + EMU); await sleep(800);
  await T.screenshot({ path: 'shots_free/t_start.png', fullPage: true });
  await T.click('#freeBtn'); await sleep(300);
  check((await T.textContent('#freeErr')).includes('Klasse'), 'Ohne Klassenname: Hinweis');
  await T.fill('#freeKl', '1FSA'); await T.click('#freeBtn'); await sleep(1500);
  const code = (await T.textContent('.lobby .code b')).trim();
  check(/^[A-Z2-9]{4}$/.test(code), 'Raum ' + code);
  async function phone(typed) {
    const c = await browser.newContext({ ...devices['iPhone 13'] }); const P = await c.newPage(); P.on('pageerror', e => errors.push('P ' + e.message));
    await P.goto(ORIGIN + '/live/handy.html?r=' + code + '&' + EMU); await P.waitForSelector('#nIn'); await P.fill('#nIn', typed); await P.click('#nBtn'); await sleep(900); return P;
  }
  const P = [await phone('leonie'), await phone('Max'), await phone('Leonie'), await phone('Kevin der Coole')];
  await sleep(1200);
  const nm = []; for (const p of P) nm.push((await p.textContent('#pName')).trim());
  check(nm[0] === 'Leonie' && nm[1] === 'Max' && nm[3] === 'Kevin der Coole', 'Freie Namen angenommen: ' + nm.join(', '));
  check(nm[2] === '' && (await P[2].textContent('#pMain')).includes('schon angemeldet'), 'Doppelter Name: „schon angemeldet“');
  check((await T.textContent('#lobbyN')).replace(/\s+/g, ' ').trim() === '3 angemeldet', 'Lobby: ' + (await T.textContent('#lobbyN')));
  await T.screenshot({ path: 'shots_free/t_lobby.png' });
  await T.keyboard.press('l'); await sleep(400);
  const tt = await T.textContent('#teach');
  check(tt.includes('ohne Klassenliste') && !tt.includes('Nicht angemeldet'), 'Lehreransicht: Kopf „ohne Klassenliste“, keine Fehlt-Liste');
  await T.click('button[data-a="alt"]'); await sleep(1200);
  check((await P[2].textContent('#pName')).trim() === 'Leonie 2', 'Lehrkraft lässt zweite Leonie als „Leonie 2“ zu');
  await T.click('button[data-a="remove"][data-n="Kevin der Coole"]'); await sleep(1200);
  check(!(await T.textContent('#teach')).includes('Kevin'), 'Fantasiename entfernt (Lehreransicht)');
  check(!!(await P[3].$('#nIn')), 'Entferntes Handy wieder bei der Namenseingabe');
  await T.screenshot({ path: 'shots_free/t_lehrer.png', fullPage: true });
  await T.keyboard.press('l'); await sleep(300);
  // zur ersten Frage
  for (let i = 0; i < 30; i++) { const isQ = await T.evaluate(() => !!document.querySelector('#deck > section.cur .qbody')); if (isQ) break; await T.keyboard.press('ArrowRight'); await sleep(250); }
  await sleep(800);
  for (const i of [0, 1, 2]) await P[i].click('.popt[data-i="1"]');
  await sleep(1500);
  const a = await get(`live/${code}/ans/q0`);
  check(Object.keys(a || {}).length === 3, 'Frage 1: 3 Antworten');
  await T.keyboard.press('l'); await sleep(300);
  const [dl] = await Promise.all([T.waitForEvent('download'), T.click('button[data-a="csv"]')]);
  await dl.saveAs('free.csv'); const csv = fs.readFileSync('free.csv', 'utf8');
  check(/Leonie;ja/.test(csv) && /Max;ja/.test(csv) && /Leonie 2;ja/.test(csv) && !/Kevin/.test(csv), 'CSV: Leonie, Max, Leonie 2, ohne Kevin');
  check(dl.suggestedFilename().includes('1FSA'), 'CSV-Dateiname mit Klasse: ' + dl.suggestedFilename());
  // Neu laden: Stunde fortsetzen, freier Modus bleibt
  await T.reload(); await sleep(1200);
  check(await T.isVisible('#resumeCard'), 'Nach Neuladen: „Laufende Stunde“');
  await T.click('#resumeBtn'); await sleep(1200);
  const P5 = await phone('Sophie'); await sleep(1200);
  check((await P5.textContent('#pName')).trim() === 'Sophie', 'Nach Fortsetzen: neuer freier Name angenommen');
  await T.keyboard.press('l'); await sleep(300);
  T.once('download', () => {});
  await T.click('button[data-a="end"]'); await sleep(2000);
  check((await get(`live/${code}`)) === null, 'Stunde beendet: Daten gelöscht');
  console.log(errors.length ? 'JS-Fehler: ' + errors.join(' | ') : 'JS-Fehler: keine');
  console.log(fails ? fails + ' FEHLER' : 'ALLES OK');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
