const { chromium, devices } = require('playwright');
const OUT = (process.env.OUT || require('path').join(__dirname, '..', 'build', 'shots')) + '/';
require('fs').mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || 'http://127.0.0.1:8765/index.html';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['Pixel 7'], colorScheme: 'dark', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const shot = (n) => page.screenshot({ path: OUT + n + '.png' });

  await page.goto(URL);
  await page.waitForTimeout(800);
  await shot('01-home-first-launch');
  console.log('FIRST LAUNCH:', JSON.stringify(await page.evaluate(() => window.__parolier.state().songs.map((s) => s.title))));

  await page.click('#fab');
  await page.waitForTimeout(200);
  await page.fill('#edTitle', 'Sous la pluie');
  await page.press('#edTitle', 'Enter');
  const lyrics = [
    '[Couplet 1]',
    "J'ai marché toute la nuit sous la pluie",
    'Le cœur lourd et la tête pleine de bruit',
    'Dans la ville qui dort je cherche ton regard',
    "Mais il n'y a que moi et le vent du hasard",
    '',
    '[Refrain]',
    'Et je chante pour toi, pour nous deux',
    'Une chanson qui parle de tes yeux',
    'Même si la vie nous a séparés un jour, je garderai toujours au fond de moi la trace de notre amour',
    '',
  ].join('\n');
  await page.type('#ta', lyrics, { delay: 0 });
  await page.waitForTimeout(400);
  await shot('02-editor');

  // statut / ligne courante
  const status = await page.textContent('#statusLine');
  console.log('STATUS:', status);

  // rimes depuis l'éditeur (ligne vide → mot de la ligne précédente : "amour")
  await page.click('#toolbar [data-act="rhymes"]');
  await page.waitForTimeout(400);
  await shot('03-rhyme-sheet');
  const q = await page.inputValue('.sheet input[type=search]');
  console.log('RHYME TARGET:', q);
  await page.click('.sheet [data-rtab="multi"]');
  await page.waitForTimeout(200);
  await shot('03b-rhyme-multi');
  await page.click('.sheet [data-rtab="rimes"]');
  await page.click('.sheet .word >> nth=0');
  await page.waitForTimeout(400);
  const txt = await page.inputValue('#ta');
  console.log('AFTER INSERT (end):', JSON.stringify(txt.slice(-40)));

  // section
  await page.click('#toolbar [data-act="section"]');
  await page.waitForTimeout(300);
  await shot('04-sections');
  await page.click('.sheet [data-rep]');
  await page.waitForTimeout(300);
  console.log('AFTER REPEAT:', JSON.stringify((await page.inputValue('#ta')).slice(-160)));

  // undo
  await page.click('#edUndo');
  await page.waitForTimeout(100);
  console.log('AFTER UNDO:', JSON.stringify((await page.inputValue('#ta')).slice(-60)));
  await page.click('#edRedo');

  // métronome
  await page.click('#toolbar [data-act="tempo"]');
  await page.waitForTimeout(200);
  await page.click('#metro [data-m="+"]');
  await page.waitForTimeout(100);
  await shot('05-metronome');

  // infos
  await page.click('#toolbar [data-act="info"]');
  await page.waitForTimeout(350);
  await shot('06-info');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // mémos : réservés à l'appli Android (bouton masqué dans le navigateur)
  console.log('MEMO BUTTON HIDDEN:', await page.locator('#toolbar [data-act="memo"]').isHidden());

  // prompteur
  await page.click('#toolbar [data-act="prompter"]');
  await page.waitForTimeout(300);
  await shot('08-prompter');
  await page.click('#pClose');

  // retour accueil
  await page.click('#edBack');
  await page.waitForTimeout(300);
  await shot('09-home-list');

  // idées
  await page.click('[data-tab="ideas"]');
  await page.fill('#ideaInput', "Les lampadaires comptent mes pas comme des notes de piano");
  await page.click('#ideaAdd');
  await page.waitForTimeout(200);
  await shot('10-ideas');

  // rimes
  await page.click('[data-tab="rhymes"]');
  await page.waitForTimeout(300);
  await page.fill('#rhymeInput', 'liberté');
  await page.press('#rhymeInput', 'Enter');
  await page.waitForTimeout(400);
  await shot('11-rhymes');
  await page.evaluate(() => document.querySelector('#inspire').scrollIntoView());
  await page.waitForTimeout(200);
  await shot('11b-inspire');

  // réglages + thème clair
  await page.click('[data-tab="settings"]');
  await page.waitForTimeout(200);
  await shot('12-settings');
  await page.click('.seg[data-key="theme"] [data-v="light"]');
  await page.click('.seg[data-key="countMode"] [data-v="chante"]');
  await page.waitForTimeout(200);
  await shot('13-settings-light');
  await page.click('[data-tab="songs"]');
  await page.click('.song');
  await page.waitForTimeout(400);
  await shot('14-editor-light');

  // persistance
  await page.reload();
  await page.waitForTimeout(800);
  const st = await page.evaluate(() => { const s = window.__parolier.state(); return { songs: s.songs.length, ideas: s.ideas.length, theme: s.settings.theme, bpm: s.songs[0] && s.songs[0].bpm }; });
  console.log('AFTER RELOAD:', JSON.stringify(st));

  // alignement : comparer positions gouttière / miroir
  await page.click('.song');
  await page.waitForTimeout(500);
  const align = await page.evaluate(() => {
    const kids = document.querySelectorAll('#mirror > div');
    const g = document.querySelectorAll('#gutL .g');
    const ta = document.querySelector('#ta');
    return { lines: kids.length, gutterItems: g.length, taH: ta.offsetHeight, mirrorH: document.querySelector('#mirror').offsetHeight };
  });
  console.log('ALIGN:', JSON.stringify(align));

  console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
  await browser.close();
})();
