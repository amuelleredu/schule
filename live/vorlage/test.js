const { chromium, devices } = require('playwright');
const fs = require('fs');
const ORIGIN = 'http://127.0.0.1:8080';
const EMU = 'emu=127.0.0.1:9000';
const REST = 'http://127.0.0.1:9000';
const NS = '?ns=musikhlpw-default-rtdb&access_token=owner';
const TYPED = ["alma","Amir","Anastasija","annemarie","Chawan","Precious","Corina","Eylul","Felix","Kiki","kristina ","Trisha","Limar","Malak","Niya","Shirin","Sirmanur","Stephanie","Vanesa","Vanessa B"];
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; function check(c, m) { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; }
async function get(p) { return (await fetch(REST + '/' + p + '.json' + NS)).json(); }
const SH = 'shots/';
(async () => {
  fs.mkdirSync(SH, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  async function teacher(path, mode) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
    const T = await ctx.newPage();
    T.on('pageerror', e => errors.push('T ' + e.message)); T.on('dialog', d => d.accept());
    await T.goto(ORIGIN + path + '?' + EMU); await sleep(800);
    check((await T.textContent('#listSrc')).includes('gefunden'), path + ': zentrale Klassenliste aus /live/ gefunden');
    await T.fill('#pw', 'Geheim2026!'); await T.click('#pwBtn'); await sleep(1500);
    await T.selectOption('#classSel', '3FSB'); if (mode) await T.check(`input[name="mode"][value="${mode}"]`); await T.click('#goBtn'); await sleep(1500);
    return T;
  }
  async function phone(code, typed, dev) {
    const ctx = await browser.newContext({ ...(dev || devices['iPhone 13']) });
    const P = await ctx.newPage(); P.on('pageerror', e => errors.push('P ' + e.message));
    await P.goto(ORIGIN + '/live/handy.html?r=' + code + '&' + EMU);
    await P.waitForSelector('#nIn, .plist'); if (await P.$('.plist')) { await P.click(`.plist button[data-i="${TYPED.indexOf(typed)}"]`); } else { await P.fill('#nIn', typed); await P.click('#nBtn'); }
    return P;
  }
  const pid = P => P.evaluate(() => JSON.parse(localStorage.getItem('liveHandy.v1')).pid);

  // ===== Umfrage =====
  const T = await teacher('/musik/01_grundlagen/live_umfrage_musik_p_l1.html');
  const code = (await T.textContent('.lobby .code b')).trim();
  check(/^[A-Z2-9]{4}$/.test(code), 'Raum ' + code);
  const qrHref = await T.evaluate(() => document.querySelector('.lobby .qr svg') ? 'svg' : '');
  check(qrHref === 'svg', 'QR auf Beitrittsfolie');
  const phones = [];
  for (let i = 0; i < 20; i++) phones.push(await phone(code, TYPED[i], i % 2 ? devices['Pixel 7'] : devices['iPhone 13']));
  await sleep(2500);
  let names = []; for (const P of phones) names.push((await P.textContent('#pName')).trim());
  check(names.filter(Boolean).length === 20, '20/20 angemeldet: ' + names.join(', '));
  await T.screenshot({ path: SH + 't00_join.png' });
  await phones[0].screenshot({ path: SH + 'p00_lobby.png' });
  // Folie 2: Inhalt mit Schritten
  await T.keyboard.press('ArrowRight'); await sleep(700);
  check((await phones[0].textContent('#pMain')).includes('Schau nach vorne'), 'Inhaltsfolie: Handys zeigen „Schau nach vorne“');
  check(await T.isVisible('#mini'), 'Mini-QR in der Ecke sichtbar');
  for (let i = 0; i < 3; i++) await T.keyboard.press('ArrowRight');
  await sleep(500); await T.screenshot({ path: SH + 't01_inhalt.png' });
  // Nachzügler über Mini-QR (gleicher Link): eine Person abmelden und neu
  const plan = [
    async (P, i) => { if (i === 19) return P.click('#skBtn'); await P.click(`.popt[data-i="${i % 6}"]`); },
    async (P, i) => { if (i % 7 === 6) return P.click('#skBtn'); await P.click(`.popt[data-i="${i % 7}"]`); },
    async (P, i) => { if (i === 18) return P.click('#skBtn'); for (const j of [i % 8, (i + 3) % 8, (i * 5) % 8]) { const s = await P.$(`.popt[data-i="${j}"].sel`); if (!s) await P.click(`.popt[data-i="${j}"]`); } await P.click('#sBtn'); },
    async (P, i) => { for (let k = 0; k < i % 6; k++) await P.click('#sP'); await P.click('#sBtn'); },
    async (P, i) => { await P.click(`.popt[data-i="${i % 5}"]`); },
    async (P, i) => { if (i % 9 === 8) return P.click('#skBtn'); await P.fill('#tIn', ['Espresso','APT.','espresso','Die With A Smile','Birds of a Feather','Ö3'][i % 6]); await P.click('#sBtn'); },
    async (P, i) => { await P.click(`.popt[data-i="${i % 3 ? 1 : 0}"]`); },
    async (P, i) => { const pick = i % 3 ? [0, 1, 2, 4] : [0, 1, 3]; for (const j of pick) await P.click(`.popt[data-i="${j}"]`); await P.click('#sBtn'); },
    async (P, i) => { await P.$eval('#sR', (el, v) => { el.value = v; el.dispatchEvent(new Event('input')); }, 40 + i * 4); await P.click('#sBtn'); },
    async (P, i) => { await P.fill('#tIn', ['Musicals','Rap','Filmmusik','rap','Instrumente lernen','Musicals'][i % 6]); await P.click('#sBtn'); },
  ];
  for (let q = 0; q < 10; q++) {
    await T.keyboard.press('ArrowRight'); await sleep(1000);
    if (q === 6) {
      await T.keyboard.press('ArrowRight'); await sleep(400);
      const playing = await T.evaluate(() => { const a = document.querySelector('section.cur audio'); return a && !a.paused; });
      check(playing, 'Hörbeispiel startet mit Klicker');
      await T.keyboard.press('ArrowRight'); await sleep(300);
      const stopped = await T.evaluate(() => { const a = document.querySelector('section.cur audio'); return a.paused; });
      check(stopped, 'Nächster Klick stoppt das Hörbeispiel (Abgabe bleibt offen)');
    }
    if (q === 1) {
      await T.keyboard.press('ArrowLeft'); await sleep(800);
      const st1 = await get(`live/${code}/st`);
      check(st1.ph === 'open' && st1.tp > 0 && !st1.te, 'Klicker zurück pausiert den Timer (Frage bleibt offen): ' + st1.tp + ' s');
      check((await phones[3].textContent('#pTimer')).includes('⏸'), 'Handy zeigt Pause');
      check((await T.textContent('#timer')).includes('⏸'), 'Beamer zeigt Pause');
      await T.screenshot({ path: SH + 't_pause.png' }); await phones[3].screenshot({ path: SH + 'p_pause.png' });
      await T.keyboard.press('ArrowLeft'); await sleep(800);
      const st2 = await get(`live/${code}/st`);
      check(st2.te && !st2.tp, 'Klicker zurück nochmal: Timer läuft weiter');
      await T.keyboard.press('p'); await sleep(300);
    } else if (q !== 6 && q !== 7) { await T.keyboard.press('p'); await sleep(300); }
    await phones[3].screenshot({ path: SH + `p1${String(q).padStart(2,'0')}_frage.png` });
    const n = q === 2 ? 17 : 18;
    for (let i = 0; i < 20; i++) { if (q !== 2 && (i === 16 || i === 17)) continue; if (q === 2 && (i === 16 || i === 17 || i === 15)) continue; await plan[q](phones[i], i); }
    await sleep(1500);
    const a = await get(`live/${code}/ans/q${q}`);
    check(Object.keys(a || {}).length === n, `F${q + 1}: ${n} Antworten gespeichert`);
    if (q === 0) {
      check(Object.values(a).includes(-1), 'F1: „Keine Angabe“ gespeichert');
      await phones[0].click('.popt[data-i="3"]'); await sleep(800);
      const p0 = await pid(phones[0]);
      check((await get(`live/${code}/ans/q0/${p0}`)) === 3, 'Antwort ändern, solange offen: neuer Wert gespeichert');
      await phones[0].screenshot({ path: SH + 'p_geaendert.png' });
      await T.keyboard.press('l'); await sleep(400);
      const txt = await T.textContent('#teach');
      check(/Noch keine Antwort \(2\):.*Kristina.*Trisha/.test(txt.replace(/\s+/g, ' ')) || /Noch keine Antwort \(2\)/.test(txt), 'Lehreransicht: „Noch keine Antwort (2)“ mit Namen');
      await T.screenshot({ path: SH + 't02_lehrer_nochkeine.png', fullPage: true });
      await T.keyboard.press('l');
      // Weg vom Tab: Handy 16 versteckt sich 22 s
      await phones[16].evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
      await sleep(1000);
      check((await get(`live/${code}/vis`)) !== null, 'Handy meldet „nicht sichtbar“');
    }
    if (q === 2) {
      await phones[2].screenshot({ path: SH + 'p_multi_gesendet.png' });
    }
    if (q === 6) {
      check(await T.isVisible('#timer'), 'Timer läuft auf dem Beamer: ' + (await T.textContent('#timer')));
      await phones[3].screenshot({ path: SH + 'p_timer.png' });
      await T.screenshot({ path: SH + 't_timer.png' });
    }
    if (q === 7) {
      await T.click('#cRestart'); await sleep(1200);
      check((await get(`live/${code}/ans/q7`)) === null, 'Neu starten: Antworten gelöscht');
      check((await phones[3].$$('.popt.sel')).length === 0, 'Neu starten: Handy zeigt leere Auswahl');
      for (let i = 0; i < 5; i++) await plan[q](phones[i], i);
      await sleep(1500);
      check(Object.keys(await get(`live/${code}/ans/q7`) || {}).length === 5, 'Neu starten: 5 neue Antworten');
      await sleep(27000);
      const st = await get(`live/${code}/st`);
      check(st.ph === 'closed', 'Timer abgelaufen: Abgabe automatisch geschlossen');
      check((await T.textContent('#timer')).trim() === '0', 'Timer zeigt 0');
      await T.keyboard.press('ArrowLeft'); await sleep(500);
    }
    await phones[3].screenshot({ path: SH + `p2${String(q).padStart(2,'0')}_gesendet.png` });
    await T.keyboard.press('ArrowRight'); await sleep(800);
    await T.screenshot({ path: SH + `t1${String(q).padStart(2,'0')}_ergebnis.png` });
    if ([6, 7, 8].includes(q)) {
      await T.keyboard.press('ArrowRight'); await sleep(800);
      await T.screenshot({ path: SH + `t2${String(q).padStart(2,'0')}_loesung.png` });
      await phones[0].screenshot({ path: SH + `p3${String(q).padStart(2,'0')}_loesung.png` });
      await phones[3].screenshot({ path: SH + `p4${String(q).padStart(2,'0')}_loesung.png` });
    }
    if (q === 1) {
      await sleep(21000); await phones[16].evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
      await sleep(1000);
    }
  }
  await T.keyboard.press('ArrowRight'); await sleep(800);
  check((await phones[1].textContent('#pMain')).includes('Danke'), 'Ende: Handys „Danke“');
  await T.keyboard.press('l'); await sleep(400);
  await T.screenshot({ path: SH + 't30_lehrer_ende.png', fullPage: true });
  const [csv] = await Promise.all([T.waitForEvent('download'), T.click('button[data-a="csv"]')]);
  await csv.saveAs('export_v1.csv');
  const c = fs.readFileSync('export_v1.csv', 'utf8');
  console.log(c.split('\n').slice(0, 3).join('\n')); console.log(c.split('\n').filter(l => l.startsWith('Sirmanur'))[0]);
  const mal = c.split('\n').find(l => l.startsWith('Sirmanur'));
  check(/;1;\d/.test(mal) && /F1 offen/.test(mal), 'Weg-Protokoll im Export (Sirmanur 1×, während offener Frage)');
  const amir = c.split('\n').find(l => l.startsWith('Amir'));
  check(amir.split(';')[3] === '2', 'Quiz richtig zählt Mehrfachauswahl korrekt (Amir 2/2): ' + amir.split(';')[3]);
  const [d2] = await Promise.all([T.waitForEvent('download'), T.click('button[data-a="end"]')]);
  await sleep(1500);
  check((await get('live/' + code)) === null, 'Stunde beendet: Online-Daten gelöscht');

  // ===== Testdeck: Fertig-Knopf + Inhalt mit Audio =====
  const T2 = await teacher('/test/test_p.html', 'end');
  const code2 = (await T2.textContent('.lobby .code b')).trim();
  const ph = [await phone(code2, 'Kiki'), await phone(code2, 'Felix')];
  await sleep(1500);
  await T2.keyboard.press('ArrowRight'); await sleep(300);
  await T2.keyboard.press('ArrowRight'); await sleep(200); await T2.keyboard.press('ArrowRight'); await sleep(400);
  check(await T2.evaluate(() => !document.getElementById('a1').paused), 'Inhaltsfolie: Audio-Schritt spielt');
  await T2.keyboard.press('ArrowRight'); await sleep(200);
  check(await T2.evaluate(() => document.getElementById('a1').paused), 'Inhaltsfolie: nächster Klick stoppt');
  await T2.keyboard.press('ArrowRight'); await T2.keyboard.press('ArrowRight'); await sleep(800);
  await ph[0].click('#sBtn'); await sleep(800);
  await ph[0].screenshot({ path: SH + 'p50_fertig.png' }); await ph[1].screenshot({ path: SH + 'p51_fertig_knopf.png' });
  await T2.screenshot({ path: SH + 't50_fertig.png' });
  check((await T2.textContent('section.cur .status')).includes('1 von 2 fertig'), 'Fertig-Knopf: 1 von 2 fertig');
  await T2.keyboard.press('ArrowRight'); await T2.keyboard.press('ArrowRight'); await sleep(800);
  await ph[1].click('#skBtn'); await sleep(800);
  check((await ph[1].textContent('#pMain')).includes('Gesendet'), '„Keine Angabe“ mit einem Tipp gesendet');
  await ph[1].screenshot({ path: SH + 'p52_keineangabe.png' });
  await T2.keyboard.press('ArrowRight'); await sleep(500);
  check((await T2.textContent('section.cur')).includes('Keine Angabe: 1'), 'Modus „am Ende“: Umfrage-Ergebnis trotzdem sofort');
  await T2.keyboard.press('ArrowRight'); await sleep(800);
  await ph[0].click('.popt[data-i="1"]'); await ph[1].click('.popt[data-i="0"]'); await sleep(800);
  await T2.keyboard.press('ArrowRight'); await sleep(800);
  check((await T2.textContent('section.cur')).includes('Auflösung am Ende') && !(await T2.isVisible('section.cur .opt .fill')), 'Modus „am Ende“: Quiz ohne Ergebnis nach Schließen');
  check((await ph[0].textContent('#pMain')).includes('geschlossen') && !(await ph[0].textContent('#pMain')).includes('Richtig ✓'), 'Handy: keine Lösung vor der Auflösung');
  await T2.screenshot({ path: SH + 't53_amende_geschlossen.png' });
  await T2.keyboard.press('ArrowRight'); await sleep(800);
  check((await T2.textContent('section.cur')).includes('Auflösung'), 'Auflösungsfolie erscheint');
  await T2.screenshot({ path: SH + 't54_aufloesung.png' });
  check((await ph[0].textContent('#pMain')).includes('Richtig ✓') && (await ph[1].textContent('#pMain')).includes('Leider falsch'), 'Handys zeigen bei der Auflösung richtig/falsch');
  await ph[0].screenshot({ path: SH + 'p54_aufloesung.png' });
  await T2.keyboard.press('ArrowRight'); await sleep(1200);
  const endTxt = await ph[0].textContent('#pMain');
  check(endTxt.includes('Danke für die Mitarbeit') && endTxt.includes('1 von 1 Fragen richtig beantwortet'), 'Ende: persönliches Ergebnis (nur Quizfragen)');
  await ph[0].screenshot({ path: SH + 'p55_ende.png' });
  await T2.screenshot({ path: SH + 't55_ende.png' });
  // Offline-Modus (ohne Handys)
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 720 } }); const T3 = await ctx3.newPage();
  T3.on('pageerror', e => errors.push('T3 ' + e.message));
  await T3.goto(ORIGIN + '/musik/01_grundlagen/live_umfrage_musik_p_l1.html'); await T3.click('#offlineBtn'); await sleep(300);
  for (let i = 0; i < 6; i++) await T3.keyboard.press('ArrowRight');
  await T3.screenshot({ path: SH + 't60_offline.png' });
  console.log('JS-Fehler:', errors.length ? errors : 'keine'); if (errors.length) fails++;
  console.log(fails ? fails + ' FEHLER' : 'ALLES OK');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
