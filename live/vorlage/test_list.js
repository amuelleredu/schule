const { chromium, devices } = require('playwright');
const ORIGIN = 'http://127.0.0.1:8080', EMU = 'emu=127.0.0.1:9000', REST = 'http://127.0.0.1:9000', NS = '?ns=musikhlpw-default-rtdb&access_token=owner';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; function check(c, m) { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; }
async function get(p) { return (await fetch(REST + '/' + p + '.json' + NS)).json(); }
const EXPECT_LIST = process.argv[2] !== 'alt';
(async () => {
  require('fs').mkdirSync('shots_list', { recursive: true });
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const T = await ctx.newPage(); T.on('pageerror', e => errors.push('T ' + e.message)); T.on('dialog', d => d.accept());
  await T.goto(ORIGIN + '/musik/bach/bach_praeludium_p_l1.html?' + EMU); await sleep(800);
  await T.fill('#pw', 'Geheim2026!'); await T.click('#pwBtn'); await sleep(1500);
  await T.selectOption('#classSel', '3FSB'); await T.click('#goBtn'); await sleep(1500);
  const code = (await T.textContent('.lobby .code b')).trim();
  async function open() { const c = await browser.newContext({ ...devices['iPhone 13'] }); const P = await c.newPage(); P.on('pageerror', e => errors.push('P ' + e.message)); await P.goto(ORIGIN + '/live/handy.html?r=' + code + '&' + EMU); await P.waitForSelector('#nIn, .plist'); await sleep(500); return P; }
  if (!EXPECT_LIST) {
    const P = await open();
    check(!!(await P.$('#nIn')) && !(await P.$('.plist')), 'Alte Firebase-Regeln: Handy zeigt Eingabefeld (wie bisher)');
    await P.fill('#nIn', 'alma'); await P.click('#nBtn'); await sleep(1200);
    check((await P.textContent('#pName')).trim() === 'Alma', 'Alte Regeln: Eintippen funktioniert');
  } else {
    const A = await open(), B = await open(), C = await open();
    check((await A.$$('.plist button')).length === 20, 'Handy zeigt 20 Namen zum Auswählen');
    await A.screenshot({ path: 'shots_list/p_liste.png', fullPage: true });
    await A.click('.plist button:has-text("Felix")'); await sleep(1200);
    check((await A.textContent('#pName')).trim() === 'Felix', 'Antippen: als Felix angemeldet');
    check(await B.$eval('.plist button[data-i="8"]', b => b.disabled && b.textContent === 'Felix'), 'Anderes Handy: Felix ausgegraut');
    await B.screenshot({ path: 'shots_list/p_liste_vergeben.png', fullPage: true });
    await B.click('.plist button:has-text("Kiki")'); await sleep(1200);
    check((await B.textContent('#pName')).trim() === 'Kiki', 'Zweites Handy: Kiki');
    // C tippt Namen ein (Name fehlt)
    await C.click('#nMiss'); await C.waitForSelector('#nIn');
    check(!!(await C.$('.plink')), '„Zurück zur Namensliste“ vorhanden');
    await C.fill('#nIn', 'Neue Schülerin'); await C.click('#nBtn'); await sleep(1200);
    check((await C.textContent('#pMain')).includes('Klassenliste nicht'), 'Unbekannter Name: Hinweis, Lehrkraft kann zuordnen');
    // Lehrkraft meldet Felix ab -> wieder frei
    await T.keyboard.press('l'); await sleep(300);
    await T.click('button[data-a="kick"][data-n="Felix"]'); await sleep(1500);
    check(!!(await A.$('.plist')), 'Abgemeldetes Handy: wieder Namensliste');
    check(await B.evaluate(() => true) && (await get(`live/${code}/nl/t/8`)) === null, 'Felix wieder frei');
    await A.click('.plist button:has-text("Felix")'); await sleep(1200);
    check((await A.textContent('#pName')).trim() === 'Felix', 'Neu angetippt: Felix');
    await T.click('button[data-a="end"]'); await sleep(1500);
    check((await get(`live/${code}`)) === null, 'Stunde beendet: Namensliste online gelöscht');
  }
  console.log(errors.length ? 'JS-Fehler: ' + errors.join(' | ') : 'JS-Fehler: keine');
  console.log(fails ? fails + ' FEHLER' : 'ALLES OK');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
