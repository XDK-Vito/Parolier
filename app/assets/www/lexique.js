/*
 * Lexique — moteur phonétique de Parolier : syllabes, sons de fin de vers, rimes.
 *
 * dict.txt contient « mot<TAB>phonèmes » du plus courant au plus rare.
 * Chaque phonème tient sur un caractère :
 *   voyelles  a e(é) E(è) i o O(ɔ) u(ou) y(u) 2(eu fermé) 9(eu ouvert) @(e muet) A(an) 5(in) N(on)
 *   consonnes p b t d k g f v s z S(ch) Z(j) m n J(gn) G(ng) l R j(y) w H(u de « nuit »)
 */
(function (global) {
  'use strict';

  const VOWELS = new Set(['a', 'e', 'E', 'i', 'o', 'O', 'u', 'y', '2', '9', '@', 'A', '5', 'N']);
  const LOOSE = { E: 'e', O: 'o', '2': '9', '@': '9' };
  const isV = (c) => VOWELS.has(c);
  const looseCh = (c) => LOOSE[c] || c;
  const loose = (s) => { let o = ''; for (const c of s) o += looseCh(c); return o; };

  // Formes élidées (l', qu'…) : elles ne forment pas de syllabe.
  const ELIDED = {
    l: 'l', d: 'd', j: 'Z', m: 'm', n: 'n', s: 's', t: 't', c: 's', ç: 's',
    qu: 'k', jusqu: 'Zysk', lorsqu: 'lORsk', puisqu: 'pHisk', quoiqu: 'kwak', presqu: 'pREsk',
  };

  // Mots en h « aspiré » : pas d'élision ni de liaison devant eux.
  const H_ASPIRE = new Set(('hache haie haine haïr hall halte hamac hameau hanche handicap hangar hanter harceler ' +
    'hardi hareng haricot harpe hasard hâte hausse haut haute hauts hautes hauteur havre hennir hérisson hernie ' +
    'héros hêtre heurter hibou hideux hiérarchie hisser hocher hockey hollande homard honte honteux honteuse ' +
    'hoquet hors houle housse huer huit huitième hurler hurlement hutte hippie hip-hop hold-up hamburger ' +
    'handball harcèlement hargne hasards hâtes haïe haïs hais hait haïssent hurle hurlent hurlant').split(' '));

  // Mots-outils jamais proposés comme rimes.
  const STOP = ('le la les de des du un une et ou à au aux ce ces cet sa ma ta son mon ton ses mes tes ' +
    'nos vos je tu il ils on me te se ne y en que qui dont est ai es as a sont ont été suis sommes êtes').split(' ');

  const VOWEL_LETTERS = 'aeiouyàâäéèêëîïôöùûüœæ';
  const VOWEL_RE = new RegExp('[' + VOWEL_LETTERS + ']+', 'g');

  const DISPLAY = {
    a: 'a', e: 'é', E: 'è', i: 'i', o: 'o', O: 'o', u: 'ou', y: 'u', '2': 'eu', '9': 'eu', '@': 'e',
    A: 'an', '5': 'in', N: 'on', S: 'ch', Z: 'j', J: 'gn', G: 'ng', R: 'r', H: 'u', w: 'w',
  };

  const Lex = {
    ready: false,
    words: [],
    phons: [],
    index: new Map(),
    noSuggest: new Uint8Array(0),
    _rhyme: null,
    _rev: null,
    _cache: new Map(),

    load(text) {
      const words = [];
      const phons = [];
      const index = new Map();
      const rare = [];
      let start = 0;
      const n = text.length;
      while (start < n) {
        let end = text.indexOf('\n', start);
        if (end === -1) end = n;
        const tab = text.indexOf('\t', start);
        if (tab > start && tab < end) {
          const w = text.slice(start, tab);
          if (!index.has(w)) {
            const tab2 = text.indexOf('\t', tab + 1);
            const hasFlag = tab2 !== -1 && tab2 < end;
            index.set(w, words.length);
            words.push(w);
            phons.push(text.slice(tab + 1, hasFlag ? tab2 : end));
            if (hasFlag) rare.push(words.length - 1);
          }
        }
        start = end + 1;
      }
      this.words = words;
      this.phons = phons;
      this.index = index;
      this.noSuggest = new Uint8Array(words.length);
      for (const i of rare) this.noSuggest[i] = 1;
      for (const w of STOP) {
        const i = index.get(w);
        if (i !== undefined) this.noSuggest[i] = 1;
      }
      this._rhyme = null;
      this._rev = null;
      this._cache.clear();
      this.ready = true;
    },

    // ------------------------------------------------------------ mots

    norm(raw) {
      return String(raw)
        .normalize('NFC')
        .toLowerCase()
        .replace(/[’‘`´ʼ]/g, "'")
        .replace(/^[^a-z0-9àâäçéèêëîïôöùûüÿœæ]+|[^a-z0-9àâäçéèêëîïôöùûüÿœæ]+$/g, '');
    },

    lookup(w) {
      let i = this.index.get(w);
      if (i === undefined && w.indexOf('oe') !== -1) i = this.index.get(w.replace(/oe/g, 'œ'));
      if (i === undefined && w.indexOf('ae') !== -1) i = this.index.get(w.replace(/ae/g, 'æ'));
      return i === undefined ? null : this.phons[i];
    },

    /** Infos sur un mot : phonèmes, syllabes, e muet final, début vocalique. */
    word(raw) {
      const w = this.norm(raw);
      if (!w) return null;
      const cached = this._cache.get(w);
      if (cached) return cached;
      const info = this._word(w);
      if (this._cache.size > 5000) this._cache.clear();
      this._cache.set(w, info);
      return info;
    },

    _word(w) {
      let p = null;
      let guessed = false;
      let syl = null;

      if (/^\d+$/.test(w)) {
        const words = numberToWords(parseInt(w, 10));
        if (words) return this._compound(w, words.split('-'));
      }

      p = this.lookup(w);
      if (p === null && ELIDED[w] !== undefined) {
        let n = 0;
        for (const c of ELIDED[w]) if (isV(c)) n++;
        return makeInfo(w, ELIDED[w], n, false);
      }
      if (p === null && /['-]/.test(w)) {
        const parts = w.split(/(['-])/);
        // « qu'il », « l'amour », « dis-moi », « va-t-il »
        const pieces = [];
        for (let i = 0; i < parts.length; i += 2) {
          const part = parts[i];
          if (!part) continue;
          const sep = parts[i + 1];
          if (sep === "'" && ELIDED[part] !== undefined) pieces.push({ elided: ELIDED[part] });
          else if (part === 't' && sep === '-') pieces.push({ elided: 't' });
          else pieces.push(part);
        }
        return this._compound(w, pieces);
      }
      if (p === null) {
        // pluriels / féminins de mots connus
        const tries = [];
        if (/[sx]$/.test(w)) tries.push(w.slice(0, -1));
        if (/[éiu]es?$/.test(w)) tries.push(w.replace(/es?$/, ''));
        for (const t of tries) {
          p = this.lookup(t);
          if (p !== null) break;
        }
      }
      if (p === null && this.ready) {
        const g = this.guess(w);
        if (g) {
          p = g;
          guessed = true;
        }
      }
      if (p !== null && !guessed) {
        syl = 0;
        for (const c of p) if (isV(c)) syl++;
      } else {
        syl = orthoSyllables(w);
      }
      return makeInfo(w, p, syl, guessed);
    },

    _compound(w, pieces) {
      let p = '';
      let syl = 0;
      let guessed = false;
      let last = null;
      for (const piece of pieces) {
        if (typeof piece === 'object') {
          p += piece.elided;
          for (const c of piece.elided) if (isV(c)) syl++;
          continue;
        }
        const sub = this.word(piece);
        if (!sub) continue;
        p += sub.p || '';
        syl += sub.syl;
        guessed = guessed || sub.guessed || !sub.p;
        last = sub;
      }
      const info = makeInfo(w, p || null, syl, guessed);
      if (last) info.muteE = last.muteE;
      return info;
    },

    /** Devine la fin de prononciation d'un mot inconnu d'après le mot connu le plus proche par la fin. */
    guess(w) {
      const rev = this._reverse();
      const key = reverseStr(w);
      let lo = 0;
      let hi = rev.keys.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (rev.keys[mid] < key) lo = mid + 1;
        else hi = mid;
      }
      let best = -1;
      let bestLen = 0;
      for (let k = Math.max(0, lo - 25); k < Math.min(rev.keys.length, lo + 25); k++) {
        const cand = rev.keys[k];
        let l = 0;
        while (l < cand.length && l < key.length && cand[l] === key[l]) l++;
        const idx = rev.idx[k];
        if (l > bestLen || (l === bestLen && best !== -1 && idx < best)) {
          bestLen = l;
          best = idx;
        }
      }
      if (best === -1 || bestLen < 2) return null;
      const cw = this.words[best];
      const cp = this.phons[best];
      // Part de la prononciation correspondant au suffixe commun (alignement proportionnel).
      let take = Math.max(1, Math.round(cp.length * bestLen / cw.length));
      const r = rimeOf(cp);
      if (r) take = Math.max(take, r.length);
      take = Math.min(cp.length, take);
      return cp.slice(cp.length - take);
    },

    _reverse() {
      if (this._rev) return this._rev;
      const order = [];
      for (let i = 0; i < this.words.length; i++) {
        const w = this.words[i];
        if (w.length >= 2 && !/['-]/.test(w)) order.push(i);
      }
      const keys = order.map((i) => reverseStr(this.words[i]));
      const pairs = order.map((i, k) => [keys[k], i]);
      pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]));
      this._rev = { keys: pairs.map((x) => x[0]), idx: pairs.map((x) => x[1]) };
      return this._rev;
    },

    // ------------------------------------------------------------ vers

    /**
     * Analyse une ligne. mode : 'parle' (prononciation courante) ou 'chante'
     * (les e muets comptent devant une consonne, comme dans la chanson classique).
     */
    line(text, mode) {
      const t = text.trim();
      if (!t) return { empty: true, syl: 0 };
      if (/^\[.*\]$/.test(t)) return { section: t.slice(1, -1).trim(), syl: 0 };
      const tokens = t.match(/[0-9]+|[a-zA-ZÀ-ÖØ-öø-ÿœŒæÆ]+(?:['’ʼ-][a-zA-ZÀ-ÖØ-öø-ÿœŒæÆ]+)*['’ʼ]?/g) || [];
      const infos = [];
      for (const tok of tokens) {
        const inf = this.word(tok);
        if (inf) infos.push(inf);
      }
      let syl = 0;
      for (let i = 0; i < infos.length; i++) {
        syl += infos[i].syl;
        if (mode === 'chante' && i < infos.length - 1 && infos[i].muteE && !infos[i + 1].vowelStart) syl += 1;
      }
      const last = infos.length ? infos[infos.length - 1] : null;
      const rime = last && last.p ? rimeOf(last.p) : null;
      return {
        syl,
        words: infos.length,
        last: last ? last.w : null,
        rime,
        key: rime ? loose(rime) : null,
        guessed: !!(last && last.guessed),
      };
    },

    /** Lettres de rimes (A, B, C…) par strophe. lines : résultats de line(). */
    scheme(lines) {
      const letters = new Array(lines.length).fill(null);
      let stanza = [];
      const flush = () => {
        const count = new Map();
        for (const i of stanza) count.set(lines[i].key, (count.get(lines[i].key) || 0) + 1);
        const map = new Map();
        for (const i of stanza) {
          const k = lines[i].key;
          if (!map.has(k)) map.set(k, String.fromCharCode(65 + (map.size % 26)));
          letters[i] = { letter: map.get(k), paired: count.get(k) > 1, key: k };
        }
        stanza = [];
      };
      lines.forEach((l, i) => {
        if (l.empty || l.section !== undefined) flush();
        else if (l.key) stanza.push(i);
      });
      flush();
      return letters;
    },

    // ------------------------------------------------------------ rimes

    _rhymeIndex() {
      if (this._rhyme) return this._rhyme;
      const byRime = new Map();
      const byLoose = new Map();
      const byVowel = new Map();
      const byV2 = new Map();
      const syl = new Uint8Array(this.words.length);
      const push = (m, k, i) => {
        const a = m.get(k);
        if (a) a.push(i);
        else m.set(k, [i]);
      };
      for (let i = 0; i < this.words.length; i++) {
        const w = this.words[i];
        if (this.noSuggest[i] || /['-]/.test(w)) continue;
        const p = this.phons[i];
        let vs = '';
        for (const c of p) if (isV(c)) vs += looseCh(c);
        syl[i] = vs.length;
        const r = rimeOf(p);
        if (!r) continue;
        push(byRime, r, i);
        push(byLoose, loose(r), i);
        push(byVowel, vs[vs.length - 1], i);
        if (vs.length >= 2) push(byV2, vs.slice(-2), i);
      }
      this._rhyme = { byRime, byLoose, byVowel, byV2, syl };
      return this._rhyme;
    },

    /**
     * Cherche des rimes pour un mot ou une fin de phrase.
     * Renvoie { query, phon, rime, syl, groups: [{id, label, hint, items:[{w, syl}]}] }
     */
    rhymes(query, limit) {
      limit = limit || 400;
      const q = this.norm(query);
      if (!q) return null;
      const tokens = q.split(/\s+/).filter(Boolean);
      let p = '';
      let syl = 0;
      let guessed = false;
      let lastWord = null;
      for (const tok of tokens) {
        const inf = this.word(tok);
        if (!inf) continue;
        p += inf.p || '';
        syl += inf.syl;
        guessed = guessed || inf.guessed || !inf.p;
        lastWord = inf;
      }
      if (!lastWord || !lastWord.p) return { query: q, phon: null, groups: [] };
      const lastP = lastWord.p;
      const rime = rimeOf(lastP);
      if (!rime) return { query: q, phon: p, groups: [] };

      const ix = this._rhymeIndex();
      const exclude = new Set(tokens);
      const seen = new Set();
      const riche = [];
      const suff = [];
      const pauvre = [];
      const homo = [];
      for (const i of ix.byRime.get(rime) || []) {
        const w = this.words[i];
        if (exclude.has(w)) continue;
        const cp = this.phons[i];
        seen.add(i);
        if (cp === lastP) {
          homo.push(i);
          continue;
        }
        const common = commonSuffix(cp, lastP);
        if (common >= 3) riche.push([i, common]);
        else if (common === 2) suff.push(i);
        else pauvre.push(i);
      }
      // Les plus riches d'abord, puis les plus courantes.
      riche.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      for (let k = 0; k < riche.length; k++) riche[k] = riche[k][0];
      const approx = [];
      for (const i of ix.byLoose.get(loose(rime)) || []) {
        if (seen.has(i) || exclude.has(this.words[i])) continue;
        seen.add(i);
        approx.push(i);
      }

      // Rimes multisyllabiques : mêmes voyelles sur les 2 ou 3 dernières syllabes.
      let qv = '';
      for (const c of p) if (isV(c)) qv += looseCh(c);
      const multi = [];
      if (qv.length >= 2) {
        const cands = ix.byV2.get(qv.slice(-2)) || [];
        const scored = [];
        for (const i of cands) {
          if (exclude.has(this.words[i])) continue;
          const cp = this.phons[i];
          let cv = '';
          for (const c of cp) if (isV(c)) cv += looseCh(c);
          let m = 0;
          while (m < cv.length && m < qv.length && cv[cv.length - 1 - m] === qv[qv.length - 1 - m]) m++;
          const sameEnd = loose(rimeOf(cp) || '') === loose(rime) ? 1 : 0;
          scored.push([i, m * 2 + sameEnd]);
        }
        scored.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
        for (const s of scored) multi.push(s[0]);
      }

      // Assonances : même dernière voyelle, fin différente.
      const asso = [];
      const lastVowel = looseCh(rime[0]);
      for (const i of ix.byVowel.get(lastVowel) || []) {
        if (seen.has(i) || exclude.has(this.words[i])) continue;
        asso.push(i);
        if (asso.length >= limit) break;
      }

      const mk = (arr) => arr.slice(0, limit).map((i) => ({ w: this.words[i], syl: ix.syl[i] }));
      const groups = [
        { id: 'riche', label: 'Rimes riches', hint: '3 sons communs ou plus', items: mk(riche) },
        { id: 'suff', label: 'Rimes suffisantes', hint: '2 sons communs', items: mk(suff) },
        { id: 'pauvre', label: 'Rimes pauvres', hint: 'seule la voyelle finale', items: mk(pauvre) },
        { id: 'approx', label: 'Rimes approchées', hint: 'é/è, o/ô, eu… confondus', items: mk(approx) },
        { id: 'homo', label: 'Même son', hint: 'homophones', items: mk(homo) },
        { id: 'multi', label: 'Multisyllabiques', hint: 'mêmes voyelles sur les dernières syllabes', items: mk(multi) },
        { id: 'asso', label: 'Assonances', hint: 'même voyelle finale', items: mk(asso) },
      ];
      return { query: q, phon: p, rime, display: display(rime), syl, guessed, groups };
    },

    /** Mots au hasard, courants mais pas trop. */
    randomWords(n) {
      const out = [];
      if (!this.ready) return out;
      const lo = 600;
      const hi = Math.min(this.words.length, 14000);
      let guard = 0;
      while (out.length < n && guard++ < 500) {
        const i = lo + Math.floor(Math.random() * (hi - lo));
        const w = this.words[i];
        if (!this.noSuggest[i] && w.length >= 5 && /^[a-zàâäçéèêëîïôöùûüœ]+$/.test(w) && !out.includes(w)) out.push(w);
      }
      return out;
    },

    display,
    rimeOf,
  };

  function makeInfo(w, p, syl, guessed) {
    const vowelStart = p ? isV(p[0]) && !(w[0] === 'h' && H_ASPIRE.has(w)) : /^[aeiouyàâäéèêëîïôöùûüœæ]/.test(w);
    // e muet final prononçable : « belle », « parlent », « comme »… (pas « vie », pas « moment »)
    let muteE = false;
    if (/[^aeiouyàâäéèêëîïôöùûüœæ](e|es|ent)$/.test(w) && w.length > 2) {
      if (p) {
        const lastC = p[p.length - 1];
        muteE = !isV(lastC) && !(/ent$/.test(w) && p.endsWith('A'));
        if (/ent$/.test(w) && !/e$|es$/.test(w) && p.endsWith('A')) muteE = false;
      } else {
        muteE = true;
      }
    }
    return { w, p, syl, guessed, vowelStart, muteE };
  }

  function rimeOf(p) {
    if (!p) return null;
    for (let i = p.length - 1; i >= 0; i--) if (isV(p[i])) return p.slice(i);
    return null;
  }

  function commonSuffix(a, b) {
    let n = 0;
    while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
    return n;
  }

  function reverseStr(s) {
    let o = '';
    for (let i = s.length - 1; i >= 0; i--) o += s[i];
    return o;
  }

  /** Transforme un son (« uR ») en graphie lisible (« our »). */
  function display(r) {
    if (!r) return '';
    let o = '';
    for (let i = 0; i < r.length; i++) {
      const c = r[i];
      if (c === 'j' && i === r.length - 1 && i > 0) {
        o += r[i - 1] === 'i' ? 'lle' : 'ille';
      } else {
        o += DISPLAY[c] !== undefined ? DISPLAY[c] : c;
      }
    }
    return o;
  }

  function orthoSyllables(w) {
    let s = w.replace(/qu/g, 'k').replace(/gu(?=[eiéèêy])/g, 'g');
    if (s.length > 2) s = s.replace(/([^aeiouyàâäéèêëîïôöùûüœæ])(e|es|ent)$/, '$1');
    const m = s.match(VOWEL_RE);
    return m ? m.length : (/[a-z]/.test(s) ? 1 : 0);
  }

  const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
    'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
  const TENS = { 2: 'vingt', 3: 'trente', 4: 'quarante', 5: 'cinquante', 6: 'soixante', 8: 'quatre-vingt' };

  function below100(n) {
    if (n < 17) return UNITS[n];
    if (n < 20) return 'dix-' + UNITS[n - 10];
    const t = Math.floor(n / 10);
    const u = n % 10;
    if (t === 7) return 'soixante-' + (u === 1 ? 'et-onze' : below100(10 + u));
    if (t === 9) return 'quatre-vingt-' + below100(10 + u);
    if (u === 0) return t === 8 ? 'quatre-vingts' : TENS[t];
    if (u === 1 && t !== 8) return TENS[t] + '-et-un';
    return TENS[t] + '-' + UNITS[u];
  }

  function below1000(n) {
    const c = Math.floor(n / 100);
    const r = n % 100;
    let s = '';
    if (c === 1) s = 'cent';
    else if (c > 1) s = UNITS[c] + '-cent' + (r === 0 ? 's' : '');
    if (r) s += (s ? '-' : '') + below100(r);
    return s || 'zéro';
  }

  function numberToWords(n) {
    if (!isFinite(n) || n < 0 || n >= 1000000) return null;
    const k = Math.floor(n / 1000);
    const r = n % 1000;
    let s = '';
    if (k === 1) s = 'mille';
    else if (k > 1) s = below1000(k) + '-mille';
    if (r || !s) s += (s ? '-' : '') + below1000(r);
    return s;
  }

  Lex.numberToWords = numberToWords;
  global.Lex = Lex;
  if (typeof module !== 'undefined') module.exports = Lex;
})(typeof window !== 'undefined' ? window : globalThis);
