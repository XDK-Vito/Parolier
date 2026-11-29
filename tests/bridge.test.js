// Teste le contrat JS <-> pont Android avec un faux objet window.Android.
const { chromium, devices } = require('playwright');
const OUT = (process.env.OUT || require('path').join(__dirname, '..', 'build', 'shots')) + '/';
require('fs').mkdirSync(OUT, { recursive: true });

const seed = JSON.stringify({
  version: 1,
  songs: [{ id: 'abc123', title: 'Ancien texte', text: '[Refrain]\nLa nuit tombe sur la ville\nEt mon cœur reste tranquille\n', status: 'fini', bpm: 84, key: 'Ré mineur', mood: '', notes: '', memos: [{ file: 'memo_abc123_x.m4a', name: 'Mélodie refrain', dur: 12000, at: Date.now() - 86400000 }], created: Date.now() - 864000000, updated: Date.now() - 86400000 }],
  ideas: [],
  settings: { theme: 'auto', font: 'serif', fontSize: 19, countMode: 'parle', showSyl: true, showRhymes: true },
});

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((seedData) => {
    const calls = [];
    window.__calls = calls;
    let mic = false;
    let shared = 'Une idée partagée depuis WhatsApp';
    window.Android = {
      loadData: () => { calls.push(['loadData']); return seedData; },
      loadBackup: () => seedData,
      saveData: (j) => { calls.push(['saveData', j.length]); window.__saved = j; return true; },
      takeSharedText: () => { const s = shared; shared = null; return s; },
      isSystemDark: () => true,
      setBars: (c, l) => calls.push(['setBars', c, l]),
      keepScreenOn: (on) => calls.push(['keepScreenOn', on]),
      toast: () => {},
      shareText: (s, t) => calls.push(['shareText', s, t]),
      exportFile: (n, m, c) => { calls.push(['exportFile', n, m, c.length]); setTimeout(() => window.__native('exportDone', true), 10); },
      importFile: () => { calls.push(['importFile']); },
      hasMic: () => mic,
      requestMic: () => { calls.push(['requestMic']); setTimeout(() => { mic = true; window.__native('micPermission', true); }, 20); },
      startRecording: (n) => { calls.push(['startRecording', n]); return /^[A-Za-z0-9_-]{1,80}\.m4a$/.test(n); },
      stopRecording: () => { calls.push(['stopRecording']); return 4200; },
      recordingLevel: () => 12000,
      playAudio: (n) => { calls.push(['playAudio', n]); return true; },
      stopAudio: () => calls.push(['stopAudio']),
      audioProgress: () => '[1000,4200]',
      deleteAudio: (n) => { calls.push(['deleteAudio', n]); return true; },
      shareAudio: (n, t) => calls.push(['shareAudio', n, t]),
      version: () => '1.0',
    };
  }, seed);

  await page.goto(process.env.URL || 'http://127.0.0.1:8765/index.html');
  await page.waitForTimeout(900);
  const r = {};
  r.tabAfterShare = await page.evaluate(() => document.querySelector('#bottomNav .active').dataset.tab);
  r.ideas = await page.evaluate(() => window.__parolier.state().ideas.map((i) => i.text));
  r.font = await page.evaluate(() => document.documentElement.dataset.font);
  r.setBars = await page.evaluate(() => window.__calls.filter((c) => c[0] === 'setBars'));

  // onBack depuis l'onglet idées -> revient aux textes
  r.back1 = await page.evaluate(() => window.onBack());
  r.back2 = await page.evaluate(() => window.onBack());

  // ouvrir le texte existant, mémos
  await page.click('.song');
  await page.waitForTimeout(300);
  await page.click('#toolbar [data-act="memo"]');
  await page.waitForTimeout(300);
  await page.click('.rec-btn'); // pas de micro -> demande
  await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '20-recording.png' });
  await page.waitForTimeout(500);
  await page.click('.rec-btn'); // stop
  await page.waitForTimeout(200);
  r.memos = await page.evaluate(() => window.__parolier.state().songs[0].memos.map((m) => m.name + ' ' + m.dur));
  await page.click('.memo [data-r="play"] >> nth=0');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '21-memos.png' });
  await page.evaluate(() => window.__native('audioEnded', window.__parolier.state().songs[0].memos[0].file));
  await page.waitForTimeout(100);
  r.playingAfterEnd = await page.evaluate(() => document.querySelectorAll('#memoProg').length);
  await page.click('.memo [data-r="share"] >> nth=0');
  r.backSheet = await page.evaluate(() => window.onBack()); // ferme la feuille
  await page.waitForTimeout(300);

  // partage + export depuis le menu
  await page.click('#edMore');
  await page.waitForTimeout(250);
  await page.click('.menu-item:has-text("Partager le texte")');
  await page.waitForTimeout(100);
  await page.click('#edMore');
  await page.waitForTimeout(250);
  await page.click('.menu-item:has-text("Exporter")');
  await page.waitForTimeout(100);
  await page.click('#edBack');
  await page.waitForTimeout(200);

  // import d'une sauvegarde
  await page.click('[data-tab="settings"]');
  await page.click('[data-do="import"]');
  await page.evaluate(() => window.__native('importData', JSON.stringify({ app: 'parolier', songs: [{ id: 'zzz', title: 'Importé', text: 'Bonjour\n', updated: Date.now() }], ideas: [] })));
  await page.waitForTimeout(200);
  r.songsAfterImport = await page.evaluate(() => window.__parolier.state().songs.map((s) => s.title));
  // import d'un .txt
  await page.evaluate(() => window.__native('importData', 'Mon titre\n\nPremière ligne\nDeuxième ligne'));
  await page.waitForTimeout(200);
  r.view = await page.evaluate(() => document.querySelector('#editor').hidden ? 'home' : 'editor');
  r.importedTitle = await page.inputValue('#edTitle');
  await page.click('#edBack');

  // export de sauvegarde
  await page.click('[data-tab="settings"]');
  await page.click('[data-do="backup"]');
  await page.waitForTimeout(100);

  // prompteur -> keepScreenOn
  await page.click('[data-tab="songs"]');
  await page.click('.song >> nth=0');
  await page.click('#toolbar [data-act="prompter"]');
  r.backPrompter = await page.evaluate(() => window.onBack());
  r.backEditor = await page.evaluate(() => window.onBack());
  r.backRoot = await page.evaluate(() => window.onBack());

  // onAppPause -> sauvegarde immédiate
  await page.evaluate(() => { window.__saved = null; window.onAppPause(); });
  r.savedOnPause = await page.evaluate(() => !!window.__saved && JSON.parse(window.__saved).songs.length);

  r.calls = await page.evaluate(() => window.__calls.filter((c) => !['saveData', 'setBars', 'loadData'].includes(c[0])));
  r.errors = errors;
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
