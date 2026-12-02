/* Parolier — logique de l'application */
(function () {
  'use strict';
  // Thème imposé par la page hôte (aperçu web), lu avant que l'appli ne le modifie.
  const HOST_THEME = document.documentElement.dataset.theme || '';

  // ================================================================ outils

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const plural = (n, one, many) => n + ' ' + (n > 1 ? (many || one + 's') : one);

  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    more: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    book: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3.5"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    rhyme: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
    section: '<path d="M8 4H5v16h3M16 4h3v16h-3"/><path d="M9 12h6"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    metronome: '<path d="M9.5 3h5l4.5 18H5z"/><path d="M12 15l5.5-9"/><path d="M7.2 15h9.6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.4"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>',
    share: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    send: '<path d="M5 12h12M13 6l6 6-6 6"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    textSmall: '<path d="M7 18l4-10 4 10M8.5 15h5"/>',
    textBig: '<path d="M3 20l6-16 6 16M5.4 14h7.2"/><path d="M17 8h4M19 6v4"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h4"/>',
    restore: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5M12 7.5V12l3 2"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    note: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  };
  const ic = (name) => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';

  function hydrateIcons(root) {
    $$('[data-icon]', root).forEach((el) => {
      el.innerHTML = ic(el.dataset.icon);
      el.removeAttribute('data-icon');
    });
    $$('[data-icon-left]', root).forEach((el) => {
      el.insertAdjacentHTML('afterbegin', ic(el.dataset.iconLeft));
      el.removeAttribute('data-icon-left');
    });
  }

  function sameDay(a, b) {
    const x = new Date(a);
    const y = new Date(b);
    return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
  }

  function ago(t) {
    if (!t) return '';
    const s = (Date.now() - t) / 1000;
    if (s < 60) return "à l'instant";
    if (s < 3600) return 'il y a ' + Math.floor(s / 60) + ' min';
    if (sameDay(t, Date.now())) return 'il y a ' + Math.floor(s / 3600) + ' h';
    if (sameDay(t, Date.now() - 86400000)) return 'hier';
    const d = new Date(t);
    const opts = { day: 'numeric', month: 'short' };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
    return d.toLocaleDateString('fr-FR', opts);
  }

  function fullDate(t) {
    return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) +
      ' à ' + new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  function fmtDur(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function safeFileName(s) {
    return (fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'texte').slice(0, 60);
  }

  // ================================================================ pont natif

  // Hôte natif : appli Android (window.Android) ou appli Windows (window.ParolierDesktop).
  const A = window.Android || window.ParolierDesktop || null;
  const CAN_AUDIO = !!(A && A.startRecording);
  const nativeHandlers = {};
  window.__native = (type, payload) => {
    const f = nativeHandlers[type];
    if (f) f(payload);
  };

  const Native = {
    has: !!A,
    load() {
      try { return A ? A.loadData() : localStorage.getItem('parolier.data'); } catch (e) { return null; }
    },
    save(json) {
      try {
        if (A) return A.saveData(json);
        localStorage.setItem('parolier.data', json);
        return true;
      } catch (e) { return false; }
    },
    loadBackup() {
      try { return A ? A.loadBackup() : null; } catch (e) { return null; }
    },
    isDark() {
      if (A) { try { return A.isSystemDark(); } catch (e) { /* ignore */ } }
      if (HOST_THEME) return HOST_THEME === 'dark';
      return !window.matchMedia || window.matchMedia('(prefers-color-scheme: dark)').matches;
    },
    setBars(color, light) { if (A) try { A.setBars(color, light); } catch (e) { /* ignore */ } },
    keepScreenOn(on) { if (A) try { A.keepScreenOn(on); } catch (e) { /* ignore */ } },
    share(subject, text) {
      if (A && A.shareText) return A.shareText(subject || '', text);
      copyText(text).then(() => toast('Texte copié dans le presse-papiers'));
    },
    exportFile(name, mime, content) {
      if (A && A.exportFile) return A.exportFile(name, mime, content);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([content], { type: mime }));
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('Fichier enregistré dans Téléchargements');
    },
    importFile() {
      if (A && A.importFile) return A.importFile();
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,.txt,application/json,text/plain';
      inp.onchange = () => {
        const f = inp.files && inp.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => nativeHandlers.importData(String(r.result));
        r.readAsText(f);
      };
      inp.click();
    },
    version() { try { return A ? A.version() : 'web'; } catch (e) { return '?'; } },
  };

  function copyText(text) {
    const fallback = () => {
      const t = document.createElement('textarea');
      t.value = text;
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      t.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(fallback);
    }
    fallback();
    return Promise.resolve();
  }

  // ================================================================ données

  const STATUSES = {
    idee: { label: 'Idée', many: 'Idées' },
    cours: { label: 'En cours', many: 'En cours' },
    fini: { label: 'Terminé', many: 'Terminés' },
  };

  const DEFAULT_SETTINGS = {
    theme: 'auto', font: 'sans', fontSize: 18, countMode: 'parle', showSyl: true, showRhymes: true, autoUpdate: true,
  };

  let state = { version: 1, songs: [], ideas: [], settings: Object.assign({}, DEFAULT_SETTINGS) };

  function newSong(fields) {
    const now = Date.now();
    return Object.assign({
      id: uid(), title: '', text: '', status: 'cours', bpm: null, key: '', mood: '', notes: '', memos: [],
      created: now, updated: now,
    }, fields || {});
  }

  function sanitizeSong(s) {
    if (!s || typeof s !== 'object') return null;
    const d = newSong();
    return {
      id: typeof s.id === 'string' && s.id ? s.id : d.id,
      title: String(s.title || ''),
      text: String(s.text || ''),
      status: STATUSES[s.status] ? s.status : 'cours',
      bpm: Number.isFinite(+s.bpm) && +s.bpm > 0 ? Math.round(+s.bpm) : null,
      key: String(s.key || ''),
      mood: String(s.mood || ''),
      notes: String(s.notes || ''),
      memos: Array.isArray(s.memos) ? s.memos.filter((m) => m && typeof m.file === 'string') : [],
      created: +s.created || d.created,
      updated: +s.updated || d.updated,
    };
  }

  function sanitizeState(o) {
    const st = { version: 1, songs: [], ideas: [], settings: Object.assign({}, DEFAULT_SETTINGS) };
    if (!o || typeof o !== 'object') return st;
    if (Array.isArray(o.songs)) st.songs = o.songs.map(sanitizeSong).filter(Boolean);
    if (Array.isArray(o.ideas)) {
      st.ideas = o.ideas.filter((i) => i && typeof i.text === 'string')
        .map((i) => ({ id: String(i.id || uid()), text: i.text, at: +i.at || Date.now() }));
    }
    if (o.settings && typeof o.settings === 'object') Object.assign(st.settings, o.settings);
    return st;
  }

  function loadState() {
    const raw = Native.load();
    if (!raw) { seedExample(); return; }
    try {
      state = sanitizeState(JSON.parse(raw));
    } catch (e) {
      toast('Les données semblent abîmées : rien n\'a été écrasé.');
      saveBlocked = true;
    }
  }

  /** Premier lancement : un texte et une idée d'exemple pour montrer comment ça marche. */
  function seedExample() {
    const now = Date.now();
    state.songs.push(newSong({
      title: 'Sous la pluie (exemple)', status: 'cours', bpm: 84, key: 'La mineur', mood: 'nostalgie, ville la nuit',
      notes: 'Texte d\'exemple : modifie-le ou supprime-le (menu ⋮).',
      text: '[Couplet 1]\nJ\'ai marché toute la nuit sous la pluie\nLe cœur lourd et la tête pleine de bruit\n' +
        'Dans la ville qui dort je cherche ton regard\nMais il n\'y a que moi et le vent du hasard\n\n' +
        '[Refrain]\nEt je chante pour toi, pour nous deux\nUne chanson qui parle de tes yeux\n' +
        'Même si la vie nous a séparés un jour\nJe garderai au fond de moi notre amour\n',
      created: now, updated: now - 60000,
    }));
    state.ideas.push({ id: uid(), text: 'Les lampadaires comptent mes pas comme des notes de piano (exemple)', at: now });
  }

  let saveTimer = null;
  let saveBlocked = false;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 400);
  }
  function flushSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    if (saveBlocked) return;
    const ok = Native.save(JSON.stringify(state));
    if (!ok) toast('⚠️ La sauvegarde a échoué');
  }

  const getSong = (id) => state.songs.find((s) => s.id === id);
  function touch(song) {
    song.updated = Date.now();
    persist();
  }

  // ================================================================ interface commune

  const layer = $('#layer');
  const overlays = [];

  /** Feuille qui monte du bas de l'écran. */
  function openSheet(opts) {
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused.blur) focused.blur();
    const back = document.createElement('div');
    back.className = 'backdrop';
    const sheet = document.createElement('div');
    sheet.className = 'sheet' + (opts.tall ? ' tall' : '');
    sheet.setAttribute('role', 'dialog');
    sheet.innerHTML = '<div class="sheet-head"><h2>' + esc(opts.title || '') + '</h2>' +
      '<button class="icon-btn" data-close aria-label="Fermer">' + ic('close') + '</button></div>' +
      '<div class="sheet-body"></div>';
    const body = $('.sheet-body', sheet);
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);
    if (opts.flush) body.style.padding = '0 0 12px';
    layer.appendChild(back);
    layer.appendChild(sheet);
    hydrateIcons(sheet);
    requestAnimationFrame(() => { back.classList.add('show'); sheet.classList.add('show'); });
    let closed = false;
    const entry = {
      el: sheet, body,
      close() {
        if (closed) return;
        closed = true;
        const i = overlays.indexOf(entry);
        if (i >= 0) overlays.splice(i, 1);
        back.classList.remove('show');
        sheet.classList.remove('show');
        setTimeout(() => { back.remove(); sheet.remove(); }, 230);
        if (opts.onClose) opts.onClose();
      },
    };
    back.addEventListener('click', () => entry.close());
    $('[data-close]', sheet).addEventListener('click', () => entry.close());
    overlays.push(entry);
    return entry;
  }

  /** Menu d'actions : items = [{icon, label, sub, danger, run}] */
  function openMenu(title, items) {
    const list = document.createElement('div');
    list.className = 'menu-list';
    let sheet = null;
    items.filter(Boolean).forEach((it) => {
      const b = document.createElement('button');
      b.className = 'menu-item' + (it.danger ? ' danger' : '');
      b.innerHTML = ic(it.icon) + '<span>' + esc(it.label) + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</span>';
      b.addEventListener('click', () => { sheet.close(); setTimeout(it.run, 10); });
      list.appendChild(b);
    });
    sheet = openSheet({ title, body: list, flush: true });
    return sheet;
  }

  function dialog(opts) {
    return new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'backdrop';
      const d = document.createElement('div');
      d.className = 'dialog';
      d.setAttribute('role', 'alertdialog');
      d.innerHTML = '<h2>' + esc(opts.title) + '</h2>' + (opts.message ? '<p>' + esc(opts.message) + '</p>' : '') +
        (opts.input !== undefined ? '<input class="field" value="' + esc(opts.input) + '" placeholder="' + esc(opts.placeholder || '') + '">' : '') +
        '<div class="actions"><button class="btn ghost" data-no>' + esc(opts.cancel || 'Annuler') + '</button>' +
        '<button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-yes>' + esc(opts.ok || 'OK') + '</button></div>';
      layer.appendChild(back);
      layer.appendChild(d);
      requestAnimationFrame(() => { back.classList.add('show'); d.classList.add('show'); });
      const input = $('input', d);
      if (input) setTimeout(() => { input.focus(); input.select(); }, 60);
      let done = false;
      const entry = {
        close(v) {
          if (done) return;
          done = true;
          const i = overlays.indexOf(entry);
          if (i >= 0) overlays.splice(i, 1);
          back.remove();
          d.remove();
          resolve(v);
        },
      };
      overlays.push(entry);
      back.addEventListener('click', () => entry.close(opts.input !== undefined ? null : false));
      $('[data-no]', d).addEventListener('click', () => entry.close(opts.input !== undefined ? null : false));
      $('[data-yes]', d).addEventListener('click', () => entry.close(input ? input.value : true));
      if (input) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') entry.close(input.value); });
    });
  }

  const snackEl = $('#snack');
  let snackTimer = null;
  let snackExpire = null;
  function snack(msg, action, onAction, onExpire) {
    if (snackExpire) { const f = snackExpire; snackExpire = null; f(); }
    clearTimeout(snackTimer);
    snackEl.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button>' + esc(action) + '</button>' : '');
    snackEl.classList.toggle('editor', ui.view === 'editor');
    snackEl.hidden = false;
    snackExpire = onExpire || null;
    if (action) {
      $('button', snackEl).onclick = () => {
        snackExpire = null;
        hideSnack();
        onAction();
      };
    }
    snackTimer = setTimeout(hideSnack, action ? 5000 : 2600);
  }
  function hideSnack() {
    clearTimeout(snackTimer);
    snackEl.hidden = true;
    if (snackExpire) { const f = snackExpire; snackExpire = null; f(); }
  }
  const toast = (msg) => snack(msg);

  // ================================================================ thème & réglages

  function applySettings() {
    const s = state.settings;
    const dark = s.theme === 'auto' ? Native.isDark() : s.theme === 'dark';
    const root = document.documentElement;
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.font = s.font;
    root.style.setProperty('--ed-size', clamp(+s.fontSize || 18, 13, 30) + 'px');
    Native.setBars(dark ? '#15131a' : '#fbf7f1', !dark);
  }
  nativeHandlers.systemTheme = () => { if (state.settings.theme === 'auto') applySettings(); };
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.addEventListener) mq.addEventListener('change', () => { if (state.settings.theme === 'auto') applySettings(); });
  }

  // ================================================================ navigation

  const ui = { view: 'home', tab: 'songs', filter: 'all', query: '', songId: null };

  function switchTab(tab) {
    ui.tab = tab;
    $$('#bottomNav button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.pane').forEach((p) => { p.hidden = p.dataset.pane !== tab; });
    $('#fab').hidden = tab !== 'songs';
    $('#searchToggle').hidden = tab !== 'songs';
    if (tab === 'songs') renderSongs();
    if (tab === 'ideas') renderIdeas();
    if (tab === 'rhymes') {
      if (!$('#inspire').innerHTML) renderInspire();
    }
    if (tab === 'settings') renderSettings();
    renderHomeSub();
  }

  function renderHomeSub() {
    const n = state.songs.length;
    const sub = {
      songs: n ? plural(n, 'texte') : 'Ton carnet de paroles',
      ideas: state.ideas.length ? plural(state.ideas.length, 'idée') + ' en réserve' : 'Ta boîte à idées',
      rhymes: 'Dictionnaire de rimes',
      settings: 'Réglages',
    }[ui.tab];
    $('#homeSub').textContent = sub;
  }

  window.onBack = function () {
    if (overlays.length) {
      const top = overlays[overlays.length - 1];
      top.close(top.el ? undefined : null);
      return true;
    }
    if (!$('#prompter').hidden) { Prompter.close(); return true; }
    if (ui.view === 'editor') { Editor.close(); return true; }
    if (!$('#searchBar').hidden) { toggleSearch(false); return true; }
    if (ui.tab !== 'songs') { switchTab('songs'); return true; }
    return false;
  };

  window.onAppPause = function () {
    if (ui.view === 'editor') Editor.commit();
    flushSave();
    if (Metro.on) Metro.stop();
    Prompter.pause();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) window.onAppPause(); });
  window.addEventListener('pagehide', flushSave);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') window.onBack();
  });

  // ================================================================ liste des textes

  function songPreview(s) {
    const lines = s.text.split('\n').map((l) => l.trim()).filter((l) => l && !/^\[.*\]$/.test(l));
    return lines.slice(0, 2).join('\n');
  }

  function renderSongs() {
    const chips = $('#statusChips');
    const counts = { all: state.songs.length, cours: 0, idee: 0, fini: 0 };
    state.songs.forEach((s) => { counts[s.status]++; });
    const defs = [['all', 'Tous'], ['cours', 'En cours'], ['idee', 'Idées'], ['fini', 'Terminés']];
    chips.innerHTML = defs.map(([k, l]) => '<button class="chip' + (ui.filter === k ? ' on' : '') + '" data-f="' + k + '">' +
      esc(l) + ' <span class="n">' + counts[k] + '</span></button>').join('');
    chips.hidden = state.songs.length === 0;

    const q = fold(ui.query.trim());
    let songs = state.songs.slice().sort((a, b) => b.updated - a.updated);
    if (ui.filter !== 'all') songs = songs.filter((s) => s.status === ui.filter);
    if (q) songs = songs.filter((s) => fold(s.title + '\n' + s.text + '\n' + s.mood).includes(q));

    const list = $('#songList');
    if (!state.songs.length) {
      list.innerHTML = '<div class="empty"><div class="big">✍️</div><h2>Ton carnet est vide</h2>' +
        '<p>Commence un texte : les syllabes et les rimes s\'affichent pendant que tu écris.</p>' +
        '<button class="btn primary" id="emptyNew">' + ic('plus') + 'Écrire mon premier texte</button></div>';
      $('#emptyNew').onclick = () => Editor.create();
      return;
    }
    if (!songs.length) {
      list.innerHTML = '<div class="empty"><p>Aucun texte ne correspond.</p></div>';
      return;
    }
    list.innerHTML = songs.map((s) => {
      const lines = s.text.split('\n').filter((l) => l.trim() && !/^\s*\[.*\]\s*$/.test(l)).length;
      const meta = ['<span class="pill ' + s.status + '">' + STATUSES[s.status].label + '</span>',
        '<span>' + plural(lines, 'ligne') + '</span>'];
      if (s.bpm) meta.push('<span class="dot">' + s.bpm + ' BPM</span>');
      if (s.memos.length) meta.push('<span class="dot">' + ic('mic') + ' ' + s.memos.length + '</span>');
      meta.push('<span class="dot">' + esc(ago(s.updated)) + '</span>');
      return '<div class="card song" data-id="' + esc(s.id) + '" role="button" tabindex="0">' +
        '<div class="song-main"><h3 class="' + (s.title ? '' : 'untitled') + '">' + esc(s.title || 'Sans titre') + '</h3>' +
        (songPreview(s) ? '<p class="preview">' + esc(songPreview(s)) + '</p>' : '<p class="preview"><i>Vide pour l\'instant</i></p>') +
        '<div class="meta">' + meta.join('') + '</div></div>' +
        '<button class="icon-btn" data-more aria-label="Options">' + ic('more') + '</button></div>';
    }).join('');
  }

  $('#statusChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    ui.filter = b.dataset.f;
    renderSongs();
  });

  $('#songList').addEventListener('click', (e) => {
    const card = e.target.closest('.song');
    if (!card) return;
    const song = getSong(card.dataset.id);
    if (!song) return;
    if (e.target.closest('[data-more]')) songMenu(song);
    else Editor.open(song.id);
  });

  function songMenu(song, fromEditor) {
    openMenu(song.title || 'Sans titre', [
      !fromEditor && { icon: 'edit', label: 'Ouvrir', run: () => Editor.open(song.id) },
      fromEditor && { icon: 'play', label: 'Mode prompteur', sub: 'Défilement automatique pour chanter ou enregistrer', run: () => Prompter.open(song) },
      { icon: 'share', label: 'Partager le texte', run: () => Native.share(song.title, songAsText(song)) },
      { icon: 'copy', label: 'Copier le texte', run: () => copyText(songAsText(song)).then(() => toast('Texte copié')) },
      Native.has && { icon: 'download', label: 'Exporter en fichier .txt', run: () => Native.exportFile(safeFileName(song.title) + '.txt', 'text/plain', songAsText(song)) },
      { icon: 'file', label: 'Dupliquer', sub: 'Pour essayer une autre version', run: () => duplicateSong(song, fromEditor) },
      { icon: 'trash', label: 'Supprimer', danger: true, run: () => deleteSong(song) },
    ]);
  }

  function songAsText(s) {
    return (s.title ? s.title + '\n\n' : '') + s.text.trim() + '\n';
  }

  function duplicateSong(song, open) {
    const copy = newSong(Object.assign({}, song, {
      id: uid(), title: (song.title || 'Sans titre') + ' (v2)', memos: [], created: Date.now(), updated: Date.now(),
    }));
    state.songs.push(copy);
    persist();
    if (open) Editor.open(copy.id);
    else renderSongs();
    toast('Copie créée');
  }

  function deleteSong(song) {
    const idx = state.songs.indexOf(song);
    if (idx < 0) return;
    state.songs.splice(idx, 1);
    persist();
    if (ui.view === 'editor' && ui.songId === song.id) Editor.close(true);
    renderSongs();
    renderHomeSub();
    snack('« ' + (song.title || 'Sans titre') + ' » supprimé', 'Annuler', () => {
      state.songs.push(song);
      persist();
      renderSongs();
      renderHomeSub();
    }, () => {
      if (state.songs.includes(song)) return;
      song.memos.forEach((m) => { if (CAN_AUDIO) try { A.deleteAudio(m.file); } catch (e) { /* ignore */ } });
    });
  }

  function toggleSearch(force) {
    const bar = $('#searchBar');
    const show = force !== undefined ? force : bar.hidden;
    bar.hidden = !show;
    if (show) setTimeout(() => $('#songSearch').focus(), 30);
    else {
      ui.query = '';
      $('#songSearch').value = '';
      renderSongs();
    }
  }
  $('#searchToggle').addEventListener('click', () => toggleSearch());
  $('#songSearch').addEventListener('input', (e) => { ui.query = e.target.value; renderSongs(); });

  $('#fab').addEventListener('click', () => Editor.create());
  $('#bottomNav').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) switchTab(b.dataset.tab);
  });

  // ================================================================ idées

  function addIdea(text, fromShare) {
    const t = String(text || '').trim();
    if (!t) return;
    state.ideas.unshift({ id: uid(), text: t, at: Date.now() });
    persist();
    if (fromShare) {
      if (ui.view === 'editor') Editor.close();
      switchTab('ideas');
      toast('Idée ajoutée depuis le partage');
    } else {
      renderIdeas();
      renderHomeSub();
    }
  }

  function renderIdeas() {
    const list = $('#ideaList');
    if (!state.ideas.length) {
      list.innerHTML = '<div class="empty"><div class="big">💡</div><h2>Aucune idée pour l\'instant</h2>' +
        '<p>Note ici les phrases qui te viennent dans la journée. Tu pourras les envoyer dans un texte plus tard.</p></div>';
      return;
    }
    list.innerHTML = state.ideas.map((i) => '<div class="card idea" data-id="' + esc(i.id) + '"><p>' + esc(i.text) + '</p>' +
      '<div class="idea-foot"><span class="when">' + esc(ago(i.at)) + '</span>' +
      '<button class="icon-btn" data-a="use" aria-label="Envoyer vers un texte">' + ic('send') + '</button>' +
      '<button class="icon-btn" data-a="rhyme" aria-label="Chercher des rimes">' + ic('rhyme') + '</button>' +
      '<button class="icon-btn" data-a="copy" aria-label="Copier">' + ic('copy') + '</button>' +
      '<button class="icon-btn" data-a="del" aria-label="Supprimer">' + ic('trash') + '</button></div></div>').join('');
  }

  $('#ideaAdd').addEventListener('click', () => {
    const inp = $('#ideaInput');
    if (!inp.value.trim()) { inp.focus(); return; }
    addIdea(inp.value);
    inp.value = '';
  });

  $('#ideaList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const card = b.closest('.idea');
    const idea = state.ideas.find((i) => i.id === card.dataset.id);
    if (!idea) return;
    const a = b.dataset.a;
    if (a === 'copy') copyText(idea.text).then(() => toast('Idée copiée'));
    if (a === 'rhyme') {
      switchTab('rhymes');
      const words = idea.text.trim().split(/\s+/);
      runRhymeSearch(words[words.length - 1]);
    }
    if (a === 'del') {
      const idx = state.ideas.indexOf(idea);
      state.ideas.splice(idx, 1);
      persist();
      renderIdeas();
      renderHomeSub();
      snack('Idée supprimée', 'Annuler', () => {
        state.ideas.splice(Math.min(idx, state.ideas.length), 0, idea);
        persist();
        renderIdeas();
        renderHomeSub();
      });
    }
    if (a === 'use') pickSongFor(idea);
  });

  function pickSongFor(idea) {
    const songs = state.songs.slice().sort((x, y) => y.updated - x.updated);
    openMenu('Ajouter à…', [
      { icon: 'plus', label: 'Un nouveau texte', run: () => { Editor.create({ text: idea.text + '\n' }); } },
    ].concat(songs.slice(0, 30).map((s) => ({
      icon: 'book', label: s.title || 'Sans titre', sub: 'Ajouté à la fin du texte',
      run: () => {
        s.text = s.text.replace(/\s+$/, '') + (s.text.trim() ? '\n\n' : '') + idea.text + '\n';
        touch(s);
        snack('Ajouté à « ' + (s.title || 'Sans titre') + ' »', 'Ouvrir', () => Editor.open(s.id));
      },
    }))));
  }

  nativeHandlers.sharedText = (t) => addIdea(t, true);

  // ================================================================ rimes

  let lexState = 'loading';
  const pendingLex = [];
  function whenLex(fn) {
    if (lexState === 'ready') fn();
    else pendingLex.push(fn);
  }

  function loadLexicon() {
    fetch('dict.txt')
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((t) => {
        Lex.load(t);
        lexState = 'ready';
        pendingLex.splice(0).forEach((f) => f());
      })
      .catch(() => {
        lexState = 'error';
        toast('Dictionnaire de rimes indisponible');
      });
  }

  const SYL_FILTERS = [['all', 'Toutes'], ['1', '1 syll.'], ['2', '2'], ['3', '3'], ['4', '4+']];
  const RHYME_TABS = [
    ['rimes', 'Rimes', ['riche', 'suff', 'pauvre', 'homo']],
    ['approx', 'Approchées', ['approx']],
    ['multi', 'Multisyllabiques', ['multi']],
    ['asso', 'Assonances', ['asso']],
  ];

  /**
   * Affiche les rimes de `query` dans `container`.
   * onPick(word) est appelé quand on touche un mot.
   */
  function renderRhymes(container, query, onPick, view) {
    view = view || { tab: 'rimes', syl: 'all' };
    if (lexState === 'loading') {
      container.innerHTML = '<p class="notice">Chargement du dictionnaire…</p>';
      whenLex(() => renderRhymes(container, query, onPick, view));
      return;
    }
    if (lexState === 'error') {
      container.innerHTML = '<p class="notice">Le dictionnaire n\'a pas pu être chargé.</p>';
      return;
    }
    const q = String(query || '').trim();
    if (!q) {
      container.innerHTML = '<p class="notice">Tape un mot (ou la fin d\'une phrase) pour trouver ce qui rime avec.</p>';
      return;
    }
    const res = Lex.rhymes(q, 600);
    if (!res || !res.rime) {
      container.innerHTML = '<p class="notice">Je ne sais pas prononcer « ' + esc(q) + ' ». Essaie un autre mot.</p>';
      return;
    }
    const sylOk = (n) => view.syl === 'all' || (view.syl === '4' ? n >= 4 : n === +view.syl);
    const tabCounts = {};
    RHYME_TABS.forEach(([id, , groups]) => {
      tabCounts[id] = res.groups.filter((g) => groups.includes(g.id)).reduce((n, g) => n + g.items.filter((x) => sylOk(x.syl)).length, 0);
    });
    let html = '<div class="rq"><div class="rq-word">' + esc(res.query) + '</div><div class="rq-info">' +
      plural(res.syl, 'syllabe') + ' · son final <b>« -' + esc(res.display) + ' »</b>' +
      (res.guessed ? ' · prononciation devinée' : '') + '</div></div>';
    html += '<div class="chips">' + RHYME_TABS.map(([id, label]) => '<button class="chip' + (view.tab === id ? ' on' : '') +
      '" data-rtab="' + id + '">' + label + ' <span class="n">' + tabCounts[id] + '</span></button>').join('') + '</div>';
    html += '<div class="chips">' + SYL_FILTERS.map(([id, label]) => '<button class="chip' + (view.syl === id ? ' on' : '') +
      '" data-rsyl="' + id + '">' + label + '</button>').join('') + '</div>';
    const tabDef = RHYME_TABS.find((t) => t[0] === view.tab);
    let any = false;
    res.groups.filter((g) => tabDef[2].includes(g.id)).forEach((g) => {
      const items = g.items.filter((x) => sylOk(x.syl));
      if (!items.length) return;
      any = true;
      const shown = view['more_' + g.id] ? items : items.slice(0, 60);
      html += '<div class="rgroup"><h4>' + esc(g.label) + ' <small>' + esc(g.hint) + '</small></h4><div class="words">' +
        shown.map((x) => '<button class="word" data-w="' + esc(x.w) + '">' + esc(x.w) + '<sup>' + x.syl + '</sup></button>').join('') +
        '</div>' + (items.length > shown.length ? '<button class="more-btn" data-rmore="' + g.id + '">Voir les ' + (items.length - shown.length) + ' autres</button>' : '') + '</div>';
    });
    if (!any) {
      html += '<p class="notice">' + (view.tab === 'multi' && res.syl < 2
        ? 'Les rimes multisyllabiques comparent les 2 ou 3 dernières syllabes : tape un mot plus long ou une fin de phrase (ex. « mon cœur »).'
        : 'Rien trouvé ici. Essaie un autre onglet ou un autre filtre.') + '</p>';
    }
    container.innerHTML = html;
    container.onclick = (e) => {
      const w = e.target.closest('[data-w]');
      if (w) { onPick(w.dataset.w); return; }
      const t = e.target.closest('[data-rtab]');
      if (t) { view.tab = t.dataset.rtab; renderRhymes(container, query, onPick, view); return; }
      const s = e.target.closest('[data-rsyl]');
      if (s) { view.syl = s.dataset.rsyl; renderRhymes(container, query, onPick, view); return; }
      const m = e.target.closest('[data-rmore]');
      if (m) { view['more_' + m.dataset.rmore] = true; renderRhymes(container, query, onPick, view); }
    };
  }

  function runRhymeSearch(q) {
    const inp = $('#rhymeInput');
    inp.value = q;
    inp.blur();
    renderRhymes($('#rhymeResults'), q, (w) => {
      copyText(w).then(() => toast('« ' + w + ' » copié'));
    });
  }
  $('#rhymeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    runRhymeSearch($('#rhymeInput').value);
  });

  // ---------------------------------------------------------------- inspiration

  const THEMES = [
    'La dernière fois que tu as vu quelqu\'un sans savoir que c\'était la dernière.',
    'Une ville la nuit, vue depuis le dernier bus.',
    'Une lettre que tu n\'enverras jamais.',
    'Ce que ta mère ne sait pas de toi.',
    'Le premier jour de l\'été après une année difficile.',
    'Un objet que tu gardes sans savoir pourquoi.',
    'Parler à toi-même, dix ans plus tôt.',
    'Le bruit de la pluie sur un toit de tôle.',
    'Une dispute racontée par les deux côtés.',
    'Ce que tu ferais si personne ne regardait.',
    'Le quartier où tu as grandi a changé.',
    'Une chanson d\'amour sans jamais dire « je t\'aime ».',
    'Quitter quelqu\'un qu\'on aime encore.',
    'La fierté et la peur de réussir.',
    'Un dimanche où rien ne se passe.',
    'Les promesses faites à 3 heures du matin.',
    'Un ami perdu de vue : que lui dirais-tu ?',
    'La mer, pour quelqu\'un qui ne l\'a jamais vue.',
    'Ce que l\'argent ne peut pas acheter — et ce qu\'il peut.',
    'Une fête vue par celui qui reste dans la cuisine.',
    'Le jour où tout a basculé.',
    'Écrire au futur : là où tu seras dans 5 ans.',
    'Un secret partagé dans une voiture garée.',
    'Les mains de ton grand-père ou de ta grand-mère.',
    'L\'hiver dans une petite chambre.',
    'Une rupture racontée comme un match de foot.',
    'Ton téléphone a vu toute ta vie.',
    'Danser seul dans la cuisine.',
    'Les mots qu\'on n\'a pas osé dire à l\'enterrement.',
    'Revenir dans la maison de ton enfance.',
    'L\'insomnie et les pensées qui tournent.',
    'Un premier rendez-vous raté (ou réussi).',
    'Le train qui part sans toi.',
    'Ce que tu dirais à la personne qui t\'a fait du mal.',
    'Une couleur qui résume ton année.',
    'La solitude au milieu de la foule.',
    'Un rêve d\'enfant que tu n\'as pas abandonné.',
    'Trois heures du matin, la ville t\'appartient.',
    'Pardonner — ou ne pas pardonner.',
    'Le soleil qui se lève après une nuit blanche.',
  ];
  const CHALLENGES = [
    () => 'Écris 4 vers de ' + (6 + Math.floor(Math.random() * 7)) + ' syllabes.',
    () => 'Toutes les fins de vers en « -' + pick(['our', 'é', 'i', 'an', 'on', 'eur', 'ère', 'ou', 'oir', 'ie', 'ance', 'âme', 'ible', 'eil']) + ' ».',
    () => 'Rimes croisées (ABAB) sur un couplet de 8 lignes.',
    () => 'Place au moins une rime multisyllabique par ligne.',
    () => 'Un refrain de 4 lignes qui répète la même première phrase.',
    () => 'Raconte au présent, à la deuxième personne (« tu »).',
    () => 'Pas un seul « je » dans tout le couplet.',
    () => 'Commence par la fin de l\'histoire.',
    () => 'Utilise les mots au hasard ci-dessus, dans l\'ordre.',
    () => 'Écris le refrain en premier, en 10 minutes chrono.',
  ];
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  let inspiration = null;
  function renderInspire(fresh) {
    if (fresh || !inspiration) {
      inspiration = { theme: pick(THEMES), words: lexState === 'ready' ? Lex.randomWords(4) : [], challenge: pick(CHALLENGES)() };
    }
    if (lexState !== 'ready') whenLex(() => { if (!inspiration.words.length) { inspiration.words = Lex.randomWords(4); renderInspire(); } });
    const box = $('#inspire');
    box.innerHTML = '<h3>' + ic('bulb') + ' Panne d\'inspiration ?</h3>' +
      '<div class="theme">« ' + esc(inspiration.theme) + ' »</div>' +
      (inspiration.words.length ? '<div class="words">' + inspiration.words.map((w) => '<button class="word" data-w="' + esc(w) + '">' + esc(w) + '</button>').join('') + '</div>' : '') +
      '<p class="challenge"><b>Défi :</b> ' + esc(inspiration.challenge) + '</p>' +
      '<div class="row"><button class="btn" data-ins="again">' + ic('dice') + 'Autre idée</button>' +
      '<button class="btn primary" data-ins="write">' + ic('edit') + 'Écrire là-dessus</button></div>';
    box.onclick = (e) => {
      const w = e.target.closest('[data-w]');
      if (w) { runRhymeSearch(w.dataset.w); $('#rhymeResults').scrollIntoView({ behavior: 'smooth' }); return; }
      const b = e.target.closest('[data-ins]');
      if (!b) return;
      if (b.dataset.ins === 'again') renderInspire(true);
      else {
        Editor.create({
          status: 'idee',
          mood: inspiration.theme,
          notes: 'Défi : ' + inspiration.challenge + (inspiration.words.length ? '\nMots : ' + inspiration.words.join(', ') : ''),
        });
        toast('Thème et défi notés dans « Infos »');
      }
    };
  }

  // ================================================================ réglages

  function renderSettings() {
    const s = state.settings;
    const seg = (key, opts) => '<div class="seg" data-key="' + key + '">' + opts.map(([v, l]) =>
      '<button data-v="' + v + '" class="' + (String(s[key]) === v ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
    const sw = (key) => '<label class="switch"><input type="checkbox" data-sw="' + key + '"' + (s[key] ? ' checked' : '') + '><span></span></label>';
    const memoCount = state.songs.reduce((n, x) => n + x.memos.length, 0);
    $('#settingsBody').innerHTML =
      '<div class="set-group"><h3>Apparence</h3><div class="card set-card">' +
      '<div class="set-row"><div class="lbl"><b>Thème</b></div>' + seg('theme', [['auto', 'Auto'], ['dark', 'Sombre'], ['light', 'Clair']]) + '</div>' +
      '<div class="set-row"><div class="lbl"><b>Police du texte</b></div>' + seg('font', [['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono']]) + '</div>' +
      '<div class="set-row"><div class="lbl"><b>Taille du texte</b><small id="fsVal">' + s.fontSize + ' px</small></div>' +
      '<div style="width:46%"><input type="range" min="14" max="28" step="1" value="' + s.fontSize + '" id="fsRange"></div></div>' +
      '</div></div>' +

      '<div class="set-group"><h3>Écriture</h3><div class="card set-card">' +
      '<div class="set-row"><div class="lbl"><b>Comptage des syllabes</b><small>' +
      (s.countMode === 'chante' ? 'Chanté : les e muets comptent devant une consonne (« bel-le fem-me »).' : 'Parlé : comme on le prononce au quotidien (« belle femme » = 2).') +
      '</small></div>' + seg('countMode', [['parle', 'Parlé'], ['chante', 'Chanté']]) + '</div>' +
      '<div class="set-row"><div class="lbl"><b>Syllabes à gauche</b><small>Nombre de syllabes de chaque ligne</small></div>' + sw('showSyl') + '</div>' +
      '<div class="set-row"><div class="lbl"><b>Rimes à droite</b><small>Lettres A, B, C… : même lettre = même son</small></div>' + sw('showRhymes') + '</div>' +
      '</div></div>' +

      (Updater.supported() ? '<div class="set-group"><h3>Mises à jour</h3><div class="card set-card">' +
      '<div class="set-row"><div class="lbl"><b>Vérifier automatiquement</b><small>Une fois par jour, sur GitHub</small></div>' + sw('autoUpdate') + '</div>' +
      '<button class="set-row" data-do="checkupd">' + ic('download') + '<div class="lbl"><b>' +
      (Updater.info ? 'Installer la version ' + esc(Updater.info.version) : 'Vérifier maintenant') + '</b><small>Version installée : ' + esc(Native.version()) +
      (s.lastUpdateCheck ? ' · dernière vérification ' + esc(ago(s.lastUpdateCheck)) : '') + '</small></div></button>' +
      '</div></div>' : '') +

      '<div class="set-group"><h3>Mes données</h3><div class="card set-card">' +
      (Native.has ? '<button class="set-row" data-do="backup">' + ic('download') + '<div class="lbl"><b>Exporter une sauvegarde</b><small>Tous les textes et idées dans un fichier .json' + (memoCount ? ' (sans les mémos audio)' : '') + '</small></div></button>' : '') +
      '<button class="set-row" data-do="import">' + ic('upload') + '<div class="lbl"><b>Importer</b><small>Une sauvegarde .json, ou un fichier .txt (devient un texte)</small></div></button>' +
      (Native.has ? '<button class="set-row" data-do="alltxt">' + ic('file') + '<div class="lbl"><b>Exporter tous les textes en .txt</b><small>Pratique pour imprimer ou envoyer</small></div></button>' : '') +
      (Native.has ? '<button class="set-row" data-do="restore">' + ic('restore') + '<div class="lbl"><b>Restaurer la copie automatique</b><small>Retrouve tes données telles qu\'au début de la dernière session</small></div></button>' : '') +
      '</div></div>' +

      (Native.has ? '' : '<div class="about"><b>Version web d\'essai.</b> Tes textes restent dans ce navigateur. Les mémos vocaux, le partage et l\'export de fichiers marchent dans les applis Android et Windows.</div>') +
      '<div class="about"><b>Parolier</b> ' + esc(Native.version()) + ' — gratuit et libre, fonctionne sans internet, tes textes restent sur ton appareil.<br>' +
      'Prononciations : gruut-lang-fr (licence MIT). Fréquences des mots : wordfreq, Robyn Speer (données CC BY-SA 4.0). ' +
      'Orthographe : dictionnaire Hunspell fr de Grammalecte (MPL 2.0).</div>';
    hydrateIcons($('#settingsBody'));
  }

  $('#settingsBody').addEventListener('click', (e) => {
    const segBtn = e.target.closest('.seg button');
    if (segBtn) {
      const key = segBtn.parentElement.dataset.key;
      state.settings[key] = segBtn.dataset.v;
      persist();
      applySettings();
      renderSettings();
      return;
    }
    const act = e.target.closest('[data-do]');
    if (!act) return;
    const d = act.dataset.do;
    if (d === 'backup') {
      const data = { app: 'parolier', version: 1, exported: Date.now(), songs: state.songs, ideas: state.ideas };
      Native.exportFile('parolier-sauvegarde-' + today() + '.json', 'application/json', JSON.stringify(data, null, 1));
    }
    if (d === 'import') Native.importFile();
    if (d === 'alltxt') {
      const songs = state.songs.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '', 'fr'));
      const txt = songs.map((s) => '==== ' + (s.title || 'Sans titre') + ' ====\n\n' + s.text.trim() + '\n').join('\n\n');
      Native.exportFile('parolier-textes-' + today() + '.txt', 'text/plain', txt);
    }
    if (d === 'restore') restoreBackup();
    if (d === 'checkupd') { if (Updater.info) Updater.prompt(); else Updater.check(true); }
  });
  $('#settingsBody').addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.sw) {
      state.settings[t.dataset.sw] = t.checked;
      persist();
    }
  });
  $('#settingsBody').addEventListener('input', (e) => {
    if (e.target.id === 'fsRange') {
      state.settings.fontSize = +e.target.value;
      $('#fsVal').textContent = e.target.value + ' px';
      applySettings();
      persist();
    }
  });

  nativeHandlers.exportDone = (ok) => { if (ok) toast('Fichier enregistré'); };

  nativeHandlers.importData = (text) => {
    if (text == null) return;
    let data = null;
    try { data = JSON.parse(text); } catch (e) { /* texte brut */ }
    if (data && Array.isArray(data.songs)) {
      const incoming = sanitizeState(data);
      let added = 0;
      let updated = 0;
      incoming.songs.forEach((s) => {
        const cur = getSong(s.id);
        if (!cur) { state.songs.push(s); added++; }
        else if (s.updated > cur.updated) {
          Object.assign(cur, s, { memos: cur.memos });
          updated++;
        }
      });
      let ideas = 0;
      incoming.ideas.forEach((i) => {
        if (!state.ideas.some((x) => x.id === i.id)) { state.ideas.push(i); ideas++; }
      });
      state.ideas.sort((a, b) => b.at - a.at);
      persist();
      switchTab('songs');
      toast('Import : ' + plural(added, 'texte ajouté', 'textes ajoutés') + ', ' + updated + ' mis à jour, ' + plural(ideas, 'idée'));
      return;
    }
    const t = String(text).replace(/\r\n?/g, '\n').trim();
    if (!t) { toast('Fichier vide'); return; }
    const lines = t.split('\n');
    let title = '';
    if (lines[0].length <= 60 && lines.length > 1) title = lines.shift().replace(/^=+\s*|\s*=+$/g, '').trim();
    const song = newSong({ title, text: lines.join('\n').replace(/^\n+/, '') + '\n' });
    state.songs.push(song);
    persist();
    Editor.open(song.id);
    toast('Texte importé');
  };

  async function restoreBackup() {
    const raw = Native.loadBackup();
    if (!raw) { toast('Aucune copie automatique pour l\'instant'); return; }
    let data;
    try { data = sanitizeState(JSON.parse(raw)); } catch (e) { toast('La copie automatique est illisible'); return; }
    const ok = await dialog({
      title: 'Restaurer la copie ?',
      message: 'Elle contient ' + plural(data.songs.length, 'texte') + ' et ' + plural(data.ideas.length, 'idée') +
        '. Tes données actuelles seront remplacées (pense à exporter une sauvegarde avant si besoin).',
      ok: 'Restaurer', danger: true,
    });
    if (!ok) return;
    data.settings = state.settings;
    state = data;
    saveBlocked = false;
    flushSave();
    switchTab('songs');
    toast('Copie restaurée');
  }

  // ================================================================ éditeur

  const ta = $('#ta');
  const mirror = $('#mirror');
  const gutL = $('#gutL');
  const gutR = $('#gutR');
  const edScroll = $('#edScroll');
  const statusLine = $('#statusLine');

  const Undo = {
    stack: [], index: 0, last: 0,
    reset(text) { this.stack = [{ text, s: text.length, e: text.length }]; this.index = 0; this.last = 0; },
    record(text, s, e, force) {
      const cur = this.stack[this.index];
      if (cur && cur.text === text) return;
      const now = Date.now();
      if (!force && now - this.last < 900 && this.index > 0 && this.index === this.stack.length - 1) {
        this.stack[this.index] = { text, s, e };
      } else {
        this.stack.splice(this.index + 1);
        this.stack.push({ text, s, e });
        if (this.stack.length > 300) this.stack.shift();
        this.index = this.stack.length - 1;
      }
      this.last = force ? 0 : now;
    },
    canUndo() { return this.index > 0; },
    canRedo() { return this.index < this.stack.length - 1; },
  };

  const lineCache = new Map();
  function lineInfo(line) {
    const mode = state.settings.countMode;
    const k = mode + '\u0001' + line;
    let r = lineCache.get(k);
    if (!r) {
      r = Lex.line(line, mode);
      if (lineCache.size > 4000) lineCache.clear();
      lineCache.set(k, r);
    }
    return r;
  }

  const Editor = {
    song: null,
    infos: [],
    tops: [],
    lines: [],
    curLine: -1,
    frame: 0,
    lastWidth: 0,

    create(fields) {
      const song = newSong(fields);
      state.songs.push(song);
      persist();
      this.open(song.id, true);
    },

    open(id, isNew) {
      const song = getSong(id);
      if (!song) return;
      overlays.slice().forEach((o) => o.close());
      this.song = song;
      ui.view = 'editor';
      ui.songId = id;
      $('#home').hidden = true;
      $('#editor').hidden = false;
      $('#edTitle').value = song.title;
      ta.value = song.text;
      Undo.reset(song.text);
      this.updateUndoButtons();
      this.lines = [];
      mirror.textContent = '';
      this.curLine = -1;
      edScroll.scrollTop = 0;
      Metro.hide();
      this.refresh();
      if (isNew) {
        setTimeout(() => {
          if (song.title || song.mood) ta.focus();
          else $('#edTitle').focus();
        }, 60);
      }
      if (lexState !== 'ready') whenLex(() => { lineCache.clear(); if (this.song === song) this.refresh(); });
    },

    commit() {
      if (!this.song) return;
      if (this.song.text !== ta.value) { this.song.text = ta.value; touch(this.song); }
    },

    close(deleted) {
      const song = this.song;
      if (song && !deleted) {
        this.commit();
        if (!song.title.trim() && !song.text.trim() && !song.memos.length && !song.notes.trim()) {
          const i = state.songs.indexOf(song);
          if (i >= 0) state.songs.splice(i, 1);
          persist();
        }
      }
      ta.blur();
      $('#edTitle').blur();
      Metro.stop();
      Metro.hide();
      Memos.stopAll();
      this.song = null;
      ui.view = 'home';
      ui.songId = null;
      $('#editor').hidden = true;
      $('#home').hidden = false;
      flushSave();
      switchTab(ui.tab);
    },

    onInput() {
      const v = ta.value;
      this.song.text = v;
      touch(this.song);
      Undo.record(v, ta.selectionStart, ta.selectionEnd);
      this.updateUndoButtons();
      this.schedule(true);
    },

    replaceRange(text, start, end, caret) {
      ta.focus();
      ta.setRangeText(text, start, end, 'end');
      if (caret !== undefined) ta.setSelectionRange(caret, caret);
      this.song.text = ta.value;
      touch(this.song);
      Undo.record(ta.value, ta.selectionStart, ta.selectionEnd, true);
      this.updateUndoButtons();
      this.schedule(true);
    },

    applyUndo(entry) {
      ta.value = entry.text;
      ta.setSelectionRange(entry.s, entry.e);
      this.song.text = entry.text;
      touch(this.song);
      this.updateUndoButtons();
      this.schedule(true);
    },
    undo() { if (Undo.canUndo()) { Undo.index--; this.applyUndo(Undo.stack[Undo.index]); } },
    redo() { if (Undo.canRedo()) { Undo.index++; this.applyUndo(Undo.stack[Undo.index]); } },
    updateUndoButtons() {
      $('#edUndo').disabled = !Undo.canUndo();
      $('#edRedo').disabled = !Undo.canRedo();
    },

    schedule(reveal) {
      if (reveal) this.needReveal = true;
      if (this.frame) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this.refresh();
        if (this.needReveal && document.activeElement === ta) this.reveal();
        this.needReveal = false;
      });
    },

    /** Recalcule syllabes, rimes et positions des lignes. */
    refresh() {
      if (!this.song) return;
      const text = ta.value;
      const lines = text.split('\n');
      const width = ta.clientWidth;
      // miroir : une div par ligne, mise à jour seulement si elle a changé
      if (width !== this.lastWidth) { this.lines = []; mirror.textContent = ''; this.lastWidth = width; }
      const kids = mirror.children;
      for (let i = 0; i < lines.length; i++) {
        if (this.lines[i] !== lines[i] || !kids[i]) {
          let d = kids[i];
          if (!d) { d = document.createElement('div'); mirror.appendChild(d); }
          d.textContent = lines[i] || '​';
        }
      }
      while (mirror.children.length > lines.length) mirror.lastChild.remove();
      this.lines = lines;
      ta.style.height = Math.max(mirror.offsetHeight, 0) + 'px';

      const ready = lexState === 'ready';
      const infos = ready ? lines.map(lineInfo) : lines.map(() => ({ syl: 0 }));
      this.infos = infos;
      const tops = [];
      for (let i = 0; i < lines.length; i++) tops.push(kids[i].offsetTop);
      this.tops = tops;
      const lh = parseFloat(getComputedStyle(ta).lineHeight) || 28;
      this.lh = lh;

      const showSyl = state.settings.showSyl && ready;
      const showRh = state.settings.showRhymes && ready;
      gutL.hidden = !state.settings.showSyl;
      gutR.hidden = !state.settings.showRhymes;
      let htmlL = '';
      let htmlR = '';
      const scheme = showRh ? Lex.scheme(infos) : [];
      const colors = new Map();
      for (let i = 0; i < lines.length; i++) {
        const inf = infos[i];
        const top = 'top:' + tops[i] + 'px;height:' + lh + 'px';
        if (showSyl) {
          if (inf.section !== undefined) htmlL += '<div class="g sec" style="' + top + '">§</div>';
          else if (!inf.empty && inf.syl) htmlL += '<div class="g" data-l="' + i + '" style="' + top + '">' + inf.syl + '</div>';
        }
        const sc = scheme[i];
        if (sc) {
          let style = top;
          if (sc.paired) {
            if (!colors.has(sc.key)) colors.set(sc.key, (colors.size % 8) + 1);
            style += ';--c:var(--r' + colors.get(sc.key) + ')';
          }
          htmlR += '<div class="g' + (sc.paired ? '' : ' single') + '" style="' + style + '"><b>' + sc.letter + '</b></div>';
        }
      }
      gutL.innerHTML = htmlL;
      gutR.innerHTML = htmlR;
      this.curLine = -1;
      this.updateStatus();
    },

    caretLine() {
      const pos = ta.selectionStart;
      let n = 0;
      const v = ta.value;
      for (let i = 0; i < pos; i++) if (v.charCodeAt(i) === 10) n++;
      return n;
    },

    updateStatus() {
      if (!this.song) return;
      const li = this.caretLine();
      if (li !== this.curLine) {
        const prev = $('.g.cur', gutL);
        if (prev) prev.classList.remove('cur');
        const now = $('.g[data-l="' + li + '"]', gutL);
        if (now) now.classList.add('cur');
        this.curLine = li;
      }
      const inf = this.infos[li] || { empty: true };
      let left;
      let right = '';
      if (lexState !== 'ready') {
        left = 'Chargement du dictionnaire…';
      } else if (inf.section !== undefined) {
        left = 'Section <b>' + esc(inf.section || '…') + '</b>';
      } else if (inf.empty) {
        const words = (ta.value.match(/[A-Za-zÀ-ÖØ-öø-ÿœŒ0-9]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿœŒ]+)*/g) || []).length;
        const n = this.infos.filter((x) => !x.empty && x.section === undefined).length;
        left = 'Ligne ' + (li + 1) + ' · ' + plural(n, 'ligne') + ', ' + plural(words, 'mot') + ' au total';
        right = '<span class="son">Rimes ›</span>';
      } else {
        left = 'Ligne ' + (li + 1) + ' · <b>' + plural(inf.syl, 'syllabe') + '</b>';
        if (inf.rime) right = '<span class="son">« -' + esc(Lex.display(inf.rime)) + ' » ›</span>';
      }
      statusLine.innerHTML = '<span class="grow">' + left + '</span>' + right;
    },

    /** Fait défiler pour garder le curseur visible (au-dessus du clavier). */
    reveal() {
      const li = this.caretLine();
      const kid = mirror.children[li];
      if (!kid) return;
      const v = ta.value;
      const lineStart = v.lastIndexOf('\n', ta.selectionStart - 1) + 1;
      const before = v.slice(lineStart, ta.selectionStart);
      const original = kid.textContent;
      kid.textContent = before;
      const mark = document.createElement('span');
      mark.textContent = '​';
      kid.appendChild(mark);
      const y = $('#taWrap').offsetTop + mark.offsetTop;
      kid.textContent = original;
      const lh = this.lh || 28;
      const top = edScroll.scrollTop;
      const h = edScroll.clientHeight;
      if (y < top + 8) edScroll.scrollTop = y - 8;
      else if (y + lh > top + h - 12) edScroll.scrollTop = y + lh - h + 12 + lh;
    },

    /** Mot de référence pour chercher des rimes : fin de la ligne courante, sinon de la précédente. */
    rhymeTarget() {
      const v = ta.value;
      const pos = ta.selectionStart;
      const lineStart = v.lastIndexOf('\n', pos - 1) + 1;
      const wordRe = /[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿœŒæÆ]+)*/g;
      const sel = v.slice(ta.selectionStart, ta.selectionEnd).trim();
      if (sel && sel.length < 60) return sel;
      const cur = v.slice(lineStart, pos);
      if (!/^\s*\[.*\]\s*$/.test(cur)) {
        const m = cur.match(wordRe);
        if (m) return m[m.length - 1];
      }
      const lines = v.slice(0, lineStart).split('\n');
      for (let i = lines.length - 1; i >= 0; i--) {
        const l = lines[i].trim();
        if (!l || /^\[.*\]$/.test(l)) continue;
        const m = l.match(wordRe);
        if (m) return m[m.length - 1];
      }
      return '';
    },

    openRhymes() {
      this.commit();
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const hadFocus = document.activeElement === ta;
      const target = this.rhymeTarget();
      const body = document.createElement('div');
      body.innerHTML = '<form class="rhyme-search" autocomplete="off"><span>' + ic('search') + '</span>' +
        '<input type="search" autocapitalize="none" enterkeyhint="search" placeholder="Un mot ou une fin de phrase…" value="' + esc(target) + '">' +
        '<button class="btn primary" type="submit">Rimes</button></form><div class="rhyme-results"></div>' +
        '<p class="notice" style="font-size:13px">Touche un mot pour l\'insérer à l\'endroit du curseur.</p>';
      const results = $('.rhyme-results', body);
      const input = $('input', body);
      const pickWord = (w) => {
        sheet.close();
        const v = ta.value;
        const prev = v.slice(0, start);
        const needSpace = start > 0 && !/[\s([«'’-]$/.test(prev);
        const ins = (needSpace ? ' ' : '') + w;
        this.replaceRange(ins, start, end, start + ins.length);
        toast('« ' + w + ' » ajouté');
      };
      const run = () => { input.blur(); renderRhymes(results, input.value, pickWord); };
      $('form', body).addEventListener('submit', (e) => { e.preventDefault(); run(); });
      const sheet = openSheet({ title: 'Rimes', body, tall: true, onClose: () => { if (hadFocus) setTimeout(() => ta.focus({ preventScroll: true }), 60); } });
      if (target) run();
      else setTimeout(() => input.focus(), 250);
    },

    openSections() {
      const v = ta.value;
      const couplets = (v.match(/^\s*\[couplet[^\]]*\]/gim) || []).length;
      const hasRefrain = /^\s*\[refrain[^\]]*\]/im.test(v);
      const names = ['Intro', 'Couplet ' + (couplets + 1), 'Pré-refrain', 'Refrain', 'Pont', 'Outro', 'Hook', 'Break'];
      const body = document.createElement('div');
      body.innerHTML = '<div class="sec-grid">' + names.map((n) => '<button class="btn" data-s="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>' +
        (hasRefrain ? '<button class="btn primary" style="width:100%;margin-bottom:8px" data-rep>' + ic('copy') + 'Répéter le refrain ici</button>' : '') +
        '<button class="btn ghost" style="width:100%" data-custom>' + ic('edit') + 'Autre nom…</button>';
      const sheet = openSheet({ title: 'Insérer une section', body });
      body.addEventListener('click', async (e) => {
        const s = e.target.closest('[data-s]');
        if (s) { sheet.close(); this.insertSection(s.dataset.s); return; }
        if (e.target.closest('[data-rep]')) {
          sheet.close();
          const m = ta.value.match(/^[ \t]*\[(refrain[^\]]*)\][ \t]*\n([\s\S]*?)(?=\n[ \t]*\n|\n[ \t]*\[|(?![\s\S]))/im);
          if (m) this.insertSection(m[1], m[2].replace(/\s+$/, ''));
          return;
        }
        if (e.target.closest('[data-custom]')) {
          sheet.close();
          const name = await dialog({ title: 'Nom de la section', input: '', placeholder: 'ex. Couplet 2 (rappé)', ok: 'Insérer' });
          if (name && name.trim()) this.insertSection(name.trim());
        }
      });
    },

    insertSection(name, content) {
      const v = ta.value;
      const pos = ta.selectionStart;
      const lineStart = v.lastIndexOf('\n', pos - 1) + 1;
      let lineEnd = v.indexOf('\n', pos);
      if (lineEnd < 0) lineEnd = v.length;
      const line = v.slice(lineStart, lineEnd);
      const block = '[' + name + ']\n' + (content ? content + '\n' : '');
      let ins;
      let start;
      let end;
      if (!line.trim()) {
        const before = v.slice(0, lineStart);
        const needBlank = before.trim() !== '' && !/\n[ \t]*\n$/.test(before);
        ins = (needBlank ? '\n' : '') + block;
        start = lineStart;
        end = lineEnd;
        if (end < v.length) ins += content ? '\n' : '';
      } else {
        ins = '\n\n' + block;
        start = lineEnd;
        end = lineEnd;
      }
      this.replaceRange(ins, start, end, start + ins.length - (content && end < v.length && !line.trim() ? 1 : 0));
    },

    openInfo() {
      const s = this.song;
      this.commit();
      const body = document.createElement('div');
      const lines = this.infos.filter((x) => !x.empty && x.section === undefined);
      const words = lines.reduce((n, x) => n + (x.words || 0), 0);
      const avg = lines.length ? Math.round(lines.reduce((n, x) => n + x.syl, 0) / lines.length * 10) / 10 : 0;
      body.innerHTML =
        '<label class="flabel">Avancement</label><div class="seg" data-k="status">' +
        Object.keys(STATUSES).map((k) => '<button data-v="' + k + '" class="' + (s.status === k ? 'on' : '') + '">' + STATUSES[k].label + '</button>').join('') + '</div>' +
        '<div class="frow"><div><label class="flabel">Tempo (BPM)</label><div class="stepper">' +
        '<button class="icon-btn" data-bpm="-1">' + ic('minus') + '</button><input class="field" id="fBpm" inputmode="numeric" value="' + (s.bpm || '') + '" placeholder="—">' +
        '<button class="icon-btn" data-bpm="1">' + ic('plus') + '</button></div></div>' +
        '<div><label class="flabel">Tonalité</label><input class="field" id="fKey" value="' + esc(s.key) + '" placeholder="ex. La mineur" list="keys"></div></div>' +
        '<datalist id="keys">' + ['Do', 'Do#', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa#', 'Sol', 'La♭', 'La', 'Si♭', 'Si'].map((n) => '<option value="' + n + ' majeur"><option value="' + n + ' mineur">').join('') + '</datalist>' +
        '<label class="flabel">Thème / ambiance</label><input class="field" id="fMood" value="' + esc(s.mood) + '" placeholder="ex. nostalgie, été, rupture…">' +
        '<label class="flabel">Notes</label><textarea class="field" id="fNotes" placeholder="Intention, références, idées de prod, lien vers la prod…">' + esc(s.notes) + '</textarea>' +
        '<div class="stats"><div class="stat"><b>' + lines.length + '</b><span>lignes</span></div><div class="stat"><b>' + words + '</b><span>mots</span></div>' +
        '<div class="stat"><b>' + String(avg).replace('.', ',') + '</b><span>syllabes / ligne</span></div></div>' +
        '<div class="dates">Créé le ' + esc(fullDate(s.created)) + '<br>Modifié ' + esc(ago(s.updated)) + '</div>';
      openSheet({ title: 'Infos du morceau', body, tall: true, onClose: () => { if (ui.view === 'editor') renderSongsLater(); } });
      body.addEventListener('click', (e) => {
        const b = e.target.closest('.seg button');
        if (b) {
          s.status = b.dataset.v;
          $$('.seg button', body).forEach((x) => x.classList.toggle('on', x === b));
          touch(s);
          return;
        }
        const st = e.target.closest('[data-bpm]');
        if (st) {
          const cur = s.bpm || 90;
          s.bpm = clamp(cur + (+st.dataset.bpm), 30, 300);
          $('#fBpm', body).value = s.bpm;
          touch(s);
          Metro.setBpm(s.bpm, true);
        }
      });
      body.addEventListener('input', (e) => {
        const t = e.target;
        if (t.id === 'fBpm') {
          const n = parseInt(t.value, 10);
          s.bpm = n >= 30 && n <= 300 ? n : null;
          if (s.bpm) Metro.setBpm(s.bpm, true);
        }
        if (t.id === 'fKey') s.key = t.value;
        if (t.id === 'fMood') s.mood = t.value;
        if (t.id === 'fNotes') s.notes = t.value;
        touch(s);
      });
    },
  };

  function renderSongsLater() { /* la liste est redessinée à la fermeture de l'éditeur */ }

  ta.addEventListener('input', () => Editor.onInput());
  ['keyup', 'click', 'focus', 'select'].forEach((ev) => ta.addEventListener(ev, () => Editor.updateStatus()));
  document.addEventListener('selectionchange', () => { if (ui.view === 'editor' && document.activeElement === ta) Editor.updateStatus(); });
  window.addEventListener('resize', () => {
    if (ui.view !== 'editor') return;
    Editor.schedule(document.activeElement === ta);
  });
  ta.addEventListener('focus', () => setTimeout(() => Editor.reveal(), 350));

  $('#edTitle').addEventListener('input', (e) => {
    Editor.song.title = e.target.value;
    touch(Editor.song);
  });
  $('#edTitle').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); ta.focus(); }
  });
  $('#edBack').addEventListener('click', () => Editor.close());
  $('#edUndo').addEventListener('click', () => Editor.undo());
  $('#edRedo').addEventListener('click', () => Editor.redo());
  $('#edMore').addEventListener('click', () => { Editor.commit(); songMenu(Editor.song, true); });
  statusLine.addEventListener('click', () => Editor.openRhymes());
  // Les boutons d'outils ne doivent pas faire perdre le focus (et donc fermer le clavier)
  $('#toolbar').addEventListener('mousedown', (e) => e.preventDefault());
  $('#toolbar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'rhymes') Editor.openRhymes();
    if (a === 'section') Editor.openSections();
    if (a === 'memo') Memos.open(Editor.song);
    if (a === 'tempo') Metro.toggleBar(Editor.song);
    if (a === 'info') Editor.openInfo();
    if (a === 'prompter') { Editor.commit(); Prompter.open(Editor.song); }
  });

  // ================================================================ métronome

  const Metro = {
    ctx: null, on: false, bpm: 90, beats: 4, beat: 0, next: 0, timer: null, taps: [], song: null,
    bar: $('#metro'),

    toggleBar(song) {
      if (!this.bar.hidden) { this.stop(); this.hide(); return; }
      this.song = song;
      this.bpm = song.bpm || 90;
      this.bar.hidden = false;
      $('#toolbar [data-act="tempo"]').classList.add('on');
      this.render();
      Editor.schedule();
    },
    hide() {
      this.bar.hidden = true;
      const b = $('#toolbar [data-act="tempo"]');
      if (b) b.classList.remove('on');
    },
    render() {
      this.bar.innerHTML = '<span class="beat" id="mBeat"></span>' +
        '<button class="icon-btn" data-m="-">' + ic('minus') + '</button>' +
        '<div class="bpm">' + this.bpm + '<small>BPM</small></div>' +
        '<button class="icon-btn" data-m="+">' + ic('plus') + '</button>' +
        '<button class="btn" data-m="tap">Tap</button>' +
        '<button class="btn" data-m="sig">' + ({ 4: '4/4', 3: '3/4', 6: '6/8' }[this.beats] || '—') + '</button>' +
        '<span class="sp"></span>' +
        '<button class="icon-btn big" data-m="play" aria-label="' + (this.on ? 'Arrêter' : 'Démarrer') + '">' + ic(this.on ? 'stop' : 'play') + '</button>' +
        '<button class="icon-btn" data-m="x" aria-label="Fermer">' + ic('close') + '</button>';
    },
    setBpm(b, fromInfo) {
      this.bpm = clamp(Math.round(b), 30, 300);
      if (this.song && !fromInfo) { this.song.bpm = this.bpm; touch(this.song); }
      if (!this.bar.hidden) this.render();
    },
    tap() {
      const now = performance.now();
      if (this.taps.length && now - this.taps[this.taps.length - 1] > 2000) this.taps = [];
      this.taps.push(now);
      if (this.taps.length > 5) this.taps.shift();
      if (this.taps.length >= 2) {
        const gaps = [];
        for (let i = 1; i < this.taps.length; i++) gaps.push(this.taps[i] - this.taps[i - 1]);
        this.setBpm(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
      }
    },
    start() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { toast('Audio indisponible'); return; }
      if (!this.ctx) this.ctx = new AC();
      if (this.ctx.resume) this.ctx.resume();
      this.on = true;
      this.beat = 0;
      this.next = this.ctx.currentTime + 0.08;
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), 25);
      this.render();
    },
    stop() {
      clearInterval(this.timer);
      this.timer = null;
      if (this.on) { this.on = false; if (!this.bar.hidden) this.render(); }
    },
    tick() {
      while (this.next < this.ctx.currentTime + 0.12) {
        const accent = this.beats > 1 && this.beat % this.beats === 0;
        this.click(this.next, accent);
        const delay = Math.max(0, (this.next - this.ctx.currentTime) * 1000);
        setTimeout(() => this.flash(accent), delay);
        this.beat++;
        this.next += 60 / this.bpm;
      }
    },
    click(t, accent) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.frequency.value = accent ? 1568 : 1046;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(accent ? 0.9 : 0.55, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + 0.07);
    },
    flash(accent) {
      const d = $('#mBeat');
      if (!d) return;
      d.classList.add('on');
      d.classList.toggle('accent', accent);
      setTimeout(() => d.classList.remove('on'), 90);
    },
  };
  Metro.bar.addEventListener('mousedown', (e) => e.preventDefault());
  Metro.bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    const m = b.dataset.m;
    if (m === '-') Metro.setBpm(Metro.bpm - 1);
    if (m === '+') Metro.setBpm(Metro.bpm + 1);
    if (m === 'tap') Metro.tap();
    if (m === 'sig') { Metro.beats = { 4: 3, 3: 6, 6: 1, 1: 4 }[Metro.beats] || 4; Metro.render(); }
    if (m === 'play') { if (Metro.on) Metro.stop(); else Metro.start(); }
    if (m === 'x') { Metro.stop(); Metro.hide(); Editor.schedule(); }
  });

  // ================================================================ mémos vocaux

  const Memos = {
    song: null, sheet: null, rec: null, playing: null, poll: null,

    open(song) {
      this.song = song;
      const body = document.createElement('div');
      this.sheet = openSheet({
        title: 'Mémos vocaux', body, tall: true,
        onClose: () => { if (this.rec) this.stopRec(); this.stopAll(); this.sheet = null; },
      });
      this.body = body;
      this.render();
      body.addEventListener('click', (e) => this.onClick(e));
    },

    render() {
      if (!this.body) return;
      const s = this.song;
      const recording = !!this.rec;
      let html = '<div class="rec-zone">' +
        '<button class="rec-btn' + (recording ? ' on' : '') + '" data-r="rec" aria-label="' + (recording ? 'Arrêter' : 'Enregistrer') + '">' + ic(recording ? 'stop' : 'mic') + '</button>' +
        '<div class="rec-time" id="recTime">' + (recording ? fmtDur(Date.now() - this.rec.start) : '') + '</div>' +
        (recording ? '<div class="rec-level"><i id="recLvl"></i></div>' : '<div class="notice" style="padding:0;text-align:center">Fredonne une mélodie, un flow, une idée de refrain.</div>') +
        '</div>';
      if (!CAN_AUDIO) html += '<p class="notice">L\'enregistrement fonctionne dans l\'appli Android.</p>';
      if (s.memos.length) {
        html += '<div class="card">' + s.memos.map((m) => {
          const playing = this.playing === m.file;
          return '<div class="memo" data-f="' + esc(m.file) + '">' +
            '<button class="icon-btn play" data-r="play" aria-label="' + (playing ? 'Arrêter' : 'Écouter') + '">' + ic(playing ? 'stop' : 'play') + '</button>' +
            '<div class="m-main"><div class="m-name">' + esc(m.name) + '</div><div class="m-sub">' + fmtDur(m.dur) + ' · ' + esc(ago(m.at)) + '</div>' +
            (playing ? '<div class="prog"><i id="memoProg"></i></div>' : '') + '</div>' +
            '<button class="icon-btn" data-r="rename" aria-label="Renommer">' + ic('edit') + '</button>' +
            '<button class="icon-btn" data-r="share" aria-label="Partager">' + ic('share') + '</button>' +
            '<button class="icon-btn" data-r="del" aria-label="Supprimer">' + ic('trash') + '</button></div>';
        }).join('') + '</div>';
      } else if (!recording) {
        html += '<p class="notice" style="text-align:center">Aucun mémo pour ce texte.</p>';
      }
      this.body.innerHTML = html;
    },

    async onClick(e) {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      const r = b.dataset.r;
      if (r === 'rec') { if (this.rec) this.stopRec(); else this.startRec(); return; }
      const file = b.closest('[data-f]').dataset.f;
      const memo = this.song.memos.find((m) => m.file === file);
      if (!memo) return;
      if (r === 'play') {
        if (this.playing === file) this.stopAll();
        else this.play(file);
      }
      if (r === 'rename') {
        const name = await dialog({ title: 'Renommer le mémo', input: memo.name, ok: 'Renommer' });
        if (name && name.trim()) { memo.name = name.trim(); touch(this.song); this.render(); }
      }
      if (r === 'share') { if (CAN_AUDIO) A.shareAudio(file, memo.name); }
      if (r === 'del') {
        const ok = await dialog({ title: 'Supprimer « ' + memo.name + ' » ?', message: 'L\'enregistrement sera effacé définitivement.', ok: 'Supprimer', danger: true });
        if (!ok) return;
        if (this.playing === file) this.stopAll();
        if (CAN_AUDIO) A.deleteAudio(file);
        this.song.memos = this.song.memos.filter((m) => m !== memo);
        touch(this.song);
        this.render();
      }
    },

    startRec() {
      if (!CAN_AUDIO) { toast('L\'enregistrement fonctionne dans l\'appli Android.'); return; }
      if (!A.hasMic()) {
        this.awaitingMic = true;
        A.requestMic();
        return;
      }
      this.stopAll();
      Metro.stop();
      const file = 'memo_' + this.song.id.replace(/[^A-Za-z0-9]/g, '') + '_' + Date.now().toString(36) + '.m4a';
      if (!A.startRecording(file)) { toast('Impossible de démarrer l\'enregistrement'); return; }
      this.rec = { file, start: Date.now() };
      this.render();
      this.recTimer = setInterval(() => {
        const t = $('#recTime');
        if (t) t.textContent = fmtDur(Date.now() - this.rec.start);
        const l = $('#recLvl');
        if (l) l.style.width = clamp(Math.sqrt(A.recordingLevel() / 32767) * 100, 2, 100) + '%';
      }, 120);
    },

    stopRec(durFromNative) {
      if (!this.rec) return;
      clearInterval(this.recTimer);
      const d = durFromNative !== undefined ? durFromNative : A.stopRecording();
      const rec = this.rec;
      this.rec = null;
      if (d > 300) {
        const n = this.song.memos.length + 1;
        this.song.memos.unshift({ file: rec.file, name: 'Mémo ' + n, dur: d, at: Date.now() });
        touch(this.song);
        flushSave();
      } else {
        toast('Enregistrement trop court');
      }
      this.render();
    },

    play(file) {
      if (!CAN_AUDIO) return;
      this.stopAll();
      if (!A.playAudio(file)) { toast('Lecture impossible'); return; }
      this.playing = file;
      this.render();
      this.poll = setInterval(() => {
        try {
          const [pos, dur] = JSON.parse(A.audioProgress());
          const p = $('#memoProg');
          if (p && dur) p.style.width = (pos / dur * 100) + '%';
        } catch (e) { /* ignore */ }
      }, 200);
    },

    stopAll() {
      clearInterval(this.poll);
      if (this.playing && CAN_AUDIO) { const f = this.playing; this.playing = null; A.stopAudio(); if (f) this.render(); }
      this.playing = null;
    },
  };
  nativeHandlers.micPermission = (granted) => {
    if (!Memos.awaitingMic) return;
    Memos.awaitingMic = false;
    if (granted) Memos.startRec();
    else toast('Autorise le micro dans les réglages Android pour enregistrer');
  };
  nativeHandlers.audioEnded = (file) => {
    if (Memos.playing === file) {
      clearInterval(Memos.poll);
      Memos.playing = null;
      Memos.render();
    }
  };
  nativeHandlers.recordingStopped = (d) => { if (Memos.rec) Memos.stopRec(d); };

  // ================================================================ prompteur

  const Prompter = {
    el: $('#prompter'), text: $('#prompterText'), playing: false, speed: 4, size: 30, raf: 0, last: 0, acc: 0,
    open(song) {
      this.size = state.settings.prompterSize || 30;
      this.speed = state.settings.prompterSpeed || 4;
      const lines = (song.text || '').split('\n');
      this.text.innerHTML = (song.title ? '<div class="sec">' + esc(song.title) + '</div>\n' : '') + lines.map((l) => {
        const t = l.trim();
        if (/^\[.*\]$/.test(t)) return '<div class="sec">' + esc(t.slice(1, -1)) + '</div>';
        return '<div>' + (esc(l) || '&nbsp;') + '</div>';
      }).join('');
      this.text.style.setProperty('--p-size', this.size + 'px');
      this.el.hidden = false;
      this.text.scrollTop = 0;
      ta.blur();
      Native.keepScreenOn(true);
      this.updateSpeed();
      this.pause();
    },
    close() {
      this.pause();
      this.el.hidden = true;
      Native.keepScreenOn(false);
    },
    play() {
      this.playing = true;
      $('#pPlay').innerHTML = ic('pause');
      this.last = performance.now();
      this.acc = 0;
      const step = (t) => {
        if (!this.playing) return;
        const dt = (t - this.last) / 1000;
        this.last = t;
        this.acc += dt * (8 + this.speed * 9);
        if (this.acc >= 1) {
          const px = Math.floor(this.acc);
          this.acc -= px;
          this.text.scrollTop += px;
        }
        this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    },
    pause() {
      this.playing = false;
      cancelAnimationFrame(this.raf);
      $('#pPlay').innerHTML = ic('play');
    },
    updateSpeed() { $('#pSpeed').textContent = 'vitesse ' + this.speed; },
    save() { state.settings.prompterSize = this.size; state.settings.prompterSpeed = this.speed; persist(); },
  };
  $('#pClose').addEventListener('click', () => Prompter.close());
  $('#pPlay').addEventListener('click', () => (Prompter.playing ? Prompter.pause() : Prompter.play()));
  $('#prompterText').addEventListener('click', () => (Prompter.playing ? Prompter.pause() : Prompter.play()));
  $('#pSlower').addEventListener('click', () => { Prompter.speed = clamp(Prompter.speed - 1, 1, 15); Prompter.updateSpeed(); Prompter.save(); });
  $('#pFaster').addEventListener('click', () => { Prompter.speed = clamp(Prompter.speed + 1, 1, 15); Prompter.updateSpeed(); Prompter.save(); });
  $('#pSmaller').addEventListener('click', () => { Prompter.size = clamp(Prompter.size - 3, 18, 64); Prompter.text.style.setProperty('--p-size', Prompter.size + 'px'); Prompter.save(); });
  $('#pBigger').addEventListener('click', () => { Prompter.size = clamp(Prompter.size + 3, 18, 64); Prompter.text.style.setProperty('--p-size', Prompter.size + 'px'); Prompter.save(); });

  // Clavier ouvert : on masque la barre du bas pour gagner de la place.
  let fullHeight = window.innerHeight;
  window.addEventListener('resize', () => {
    fullHeight = Math.max(fullHeight, window.innerHeight);
    document.body.classList.toggle('kb', window.innerHeight < fullHeight * 0.78);
  });

  // ================================================================ mises à jour automatiques

  // version.json décrit la dernière version publiée sur GitHub (voir tools/release.sh).
  const UPDATE_URL = 'https://raw.githubusercontent.com/XDK-Vito/Parolier/main/version.json';

  function cmpVersion(a, b) {
    const x = String(a).split('.').map((n) => parseInt(n, 10) || 0);
    const y = String(b).split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
    }
    return 0;
  }

  const Updater = {
    info: null, manual: false, sheet: null, busy: false,
    platform() { try { return A && A.platform ? A.platform() : null; } catch (e) { return null; } },
    supported() { return !!(this.platform() && A.checkUpdate); },
    target() { return this.info && this.info[this.platform()]; },

    maybeAuto() {
      if (!this.supported() || state.settings.autoUpdate === false) return;
      if (Date.now() - (+state.settings.lastUpdateCheck || 0) < 20 * 3600e3) return;
      this.check(false);
    },
    check(manual) {
      if (!this.supported()) return;
      this.manual = manual;
      if (manual) toast('Recherche de mise à jour…');
      state.settings.lastUpdateCheck = Date.now();
      persist();
      A.checkUpdate(UPDATE_URL);
    },
    onInfo(text) {
      let info = null;
      try { info = JSON.parse(text); } catch (e) { /* hors ligne */ }
      const t = info && info[this.platform()];
      if (!info || !info.version || !t || !t.url || !t.sha256 || (this.platform() === 'windows' && !t.sig)) {
        if (this.manual) toast('Impossible de vérifier : pas de connexion ?');
      } else if (cmpVersion(info.version, Native.version()) > 0) {
        this.info = info;
        this.prompt();
      } else if (this.manual) {
        toast('Tu as déjà la dernière version (' + Native.version() + ')');
      }
      if (ui.tab === 'settings' && ui.view === 'home') renderSettings();
    },
    prompt() {
      if (this.sheet || !this.info) return;
      const info = this.info;
      const body = document.createElement('div');
      body.innerHTML = '<p style="margin:0 0 10px;font-size:17px">Parolier <b>' + esc(info.version) + '</b> est disponible ' +
        '<span style="color:var(--muted)">(tu as la ' + esc(Native.version()) + ')</span>.</p>' +
        (Array.isArray(info.notes) && info.notes.length ? '<ul style="margin:0 0 14px;padding-left:20px;line-height:1.6">' +
          info.notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '') +
        '<div class="rec-level" style="width:100%;height:8px;margin:6px 0 4px" hidden data-prog><i></i></div>' +
        '<p class="notice" data-msg style="padding:6px 0"></p>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ghost" data-u="later">Plus tard</button>' +
        '<button class="btn primary" data-u="go">' + ic('download') + 'Mettre à jour</button></div>';
      this.sheet = openSheet({ title: 'Mise à jour disponible', body, onClose: () => { this.sheet = null; } });
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-u]');
        if (!b) return;
        if (b.dataset.u === 'later') { this.sheet.close(); return; }
        if (this.busy) return;
        this.busy = true;
        b.disabled = true;
        if (ui.view === 'editor') Editor.commit();
        flushSave();
        $('[data-prog]', body).hidden = false;
        this.msg('Téléchargement…');
        if (this.platform() === 'windows') A.downloadUpdate(this.target().url, this.target().sha256, this.target().sig, this.info.version);
        else A.downloadUpdate(this.target().url, this.target().sha256);
      });
    },
    msg(t) { if (this.sheet) $('[data-msg]', this.sheet.body).textContent = t; },
    onProgress(p) {
      if (!this.sheet) return;
      $('[data-prog] i', this.sheet.body).style.width = clamp(+p || 0, 0, 100) + '%';
      this.msg('Téléchargement… ' + Math.round(+p || 0) + ' %');
    },
    onReady() {
      this.busy = false;
      this.onProgress(100);
      if (this.platform() === 'android') {
        this.msg('Android va te demander de confirmer l\'installation (et, la première fois, d\'autoriser Parolier à installer des applis). Tes textes sont conservés.');
      } else {
        this.msg('Installation… Parolier va redémarrer tout seul.');
      }
      setTimeout(() => A.installUpdate(), 600);
    },
    onError(err) {
      this.busy = false;
      if (this.sheet) {
        const b = $('[data-u="go"]', this.sheet.body);
        if (b) b.disabled = false;
      }
      this.msg('La mise à jour a échoué (' + (err || 'erreur inconnue') + '). Réessaie plus tard, ou télécharge-la sur github.com/XDK-Vito/Parolier.');
    },
  };
  nativeHandlers.updateInfo = (t) => Updater.onInfo(t);
  nativeHandlers.updateProgress = (p) => Updater.onProgress(p);
  nativeHandlers.updateReady = () => Updater.onReady();
  nativeHandlers.updateError = (e) => Updater.onError(e);

  // ================================================================ démarrage

  hydrateIcons(document);
  if (!CAN_AUDIO) $('#toolbar [data-act="memo"]').hidden = true;
  loadState();
  applySettings();
  switchTab('songs');
  loadLexicon();
  if (A && A.takeSharedText) {
    try {
      const shared = A.takeSharedText();
      if (shared) addIdea(shared, true);
    } catch (e) { /* ignore */ }
  }
  setTimeout(() => Updater.maybeAuto(), 4000);
  window.__parolier = { state: () => state, Editor, Lex, Updater };
})();
