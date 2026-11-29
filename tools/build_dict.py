"""Construit le dictionnaire phonétique utilisé pour les rimes et les syllabes.

Sources (toutes installables avec pip) :
  - gruut-lang-fr (MIT)      : lexique français avec prononciations + modèle G2P
  - wordfreq (données CC BY-SA 4.0) : fréquence d'usage des mots

Usage :
  python3 -m venv .venv && .venv/bin/pip install gruut gruut-lang-fr wordfreq msgpack
  .venv/bin/python tools/build_dict.py

Sortie : app/assets/www/dict.txt — une ligne par mot, triée du plus courant au
plus rare : « mot<TAB>phonèmes[<TAB>x] », chaque phonème étant codé sur un caractère ;
« x » marque un mot absent du correcteur orthographique (non proposé en rime).
"""
import gzip
import os
import re
import sqlite3
import subprocess
import sys

import gruut_lang_fr
import msgpack
import wordfreq
from gruut.g2p import GraphemesToPhonemes

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "app", "assets", "www", "dict.txt")

# IPA -> un caractère. Voyelles : a e E i o O u y 2 9 @ A 5 N
CODE = {
    "a": "a", "ɑ": "a", "e": "e", "ɛ": "E", "i": "i", "o": "o", "ɔ": "O",
    "u": "u", "y": "y", "ø": "2", "œ": "9", "ə": "@",
    "ɑ̃": "A", "ɛ̃": "5", "œ̃": "5", "ɔ̃": "N",
    "p": "p", "b": "b", "t": "t", "d": "d", "k": "k", "ɡ": "g", "g": "g",
    "f": "f", "v": "v", "s": "s", "z": "z", "ʃ": "S", "ʒ": "Z",
    "m": "m", "n": "n", "ɲ": "J", "ŋ": "G", "l": "l", "ʁ": "R", "r": "R", "x": "R",
    "j": "j", "w": "w", "ɥ": "H",
}

WORD_RE = re.compile(r"^[a-zàâäçéèêëîïôöùûüÿœæ]+(?:[-'][a-zàâäçéèêëîïôöùûüÿœæ]+)*$")
FRENCH_MARK = re.compile(r"[àâäçéèêëîïôöùûüÿœ]")

MAX_G2P_RANK = 60000  # au-delà, les mots inconnus du lexique sont ignorés

# Corrections de prononciations erronées dans le lexique source.
OVERRIDES = {
    "ce": "s@", "ne": "n@", "ca": "sa", "bus": "bys", "fils": "fis", "os": "Os",
}
# Lettres isolées, formes élidées (l', qu'…) et mots-outils anglais : gérés à part ou inutiles.
KEEP_SINGLE = {"a", "à", "y", "o", "ô"}
REMOVE = {"qu", "jusqu", "lorsqu", "puisqu", "quoiqu", "presqu", "the", "of", "and", "to", "you",
          "new", "but", "end", "with", "for", "is", "it", "my", "ii", "iii", "iv", "vi", "vii",
          "viii", "ix", "xi", "xii", "mm", "mme", "st", "ps", "km", "fn", "tv", "etc"}


def encode(phonemes):
    out = []
    for ph in phonemes:
        ph = ph.replace("ˈ", "").replace("ˌ", "").replace("ː", "")
        if not ph or ph == "SIL":
            continue
        c = CODE.get(ph)
        if c is None:
            return None
        out.append(c)
    return "".join(out) if out else None


SLANG_OK = {"wesh", "bédo", "bendo", "sheitan", "zarma", "hagra", "gova"}


def spell_rejected(words):
    """Mots refusés par le correcteur hunspell-fr (noms propres, fautes, mots étrangers).

    Ils restent utilisés pour compter les syllabes, mais ne sont pas proposés comme rimes.
    Nécessite `apt-get install hunspell hunspell-fr` ; sinon rien n'est filtré.
    """
    try:
        res = subprocess.run(["hunspell", "-d", "fr_FR", "-l", "-i", "utf-8"],
                             input="\n".join(words).encode("utf-8"), capture_output=True, check=True)
    except (OSError, subprocess.CalledProcessError):
        print("hunspell-fr indisponible : pas de filtrage orthographique", file=sys.stderr)
        return set()
    return set(res.stdout.decode("utf-8").split()) - SLANG_OK


def load_freq(lang):
    path = os.path.join(os.path.dirname(wordfreq.__file__), "data", f"large_{lang}.msgpack.gz")
    data = msgpack.unpackb(gzip.open(path).read(), raw=False)
    rank, cb = {}, {}
    r = 0
    for bucket_index, bucket in enumerate(data[1:]):
        for w in bucket:
            if w not in rank:
                rank[w] = r
                cb[w] = bucket_index
                r += 1
    return rank, cb


def main():
    pkg = os.path.dirname(gruut_lang_fr.__file__)
    db = sqlite3.connect(os.path.join(pkg, "lexicon.db"))
    lexicon = {}
    for word, order, phon in db.execute("select word, pron_order, phonemes from word_phonemes order by word, pron_order"):
        if word in lexicon or not WORD_RE.match(word):
            continue
        enc = encode(phon.split())
        if enc:
            lexicon[word] = enc
    print("lexique :", len(lexicon), file=sys.stderr)

    fr_rank, fr_cb = load_freq("fr")
    _, en_cb = load_freq("en")
    g2p = GraphemesToPhonemes(os.path.join(pkg, "g2p", "model.crf"))

    entries = {}
    added_g2p = 0
    for word, r in sorted(fr_rank.items(), key=lambda x: x[1]):
        w = word.replace("oe", "œ") if word.replace("oe", "œ") in lexicon else word
        if w in lexicon:
            entries.setdefault(word, (r, lexicon[w]))
            continue
        if r > MAX_G2P_RANK or not WORD_RE.match(word) or len(word) < 2:
            continue
        # Pluriel / féminin d'un mot connu : même prononciation.
        base = None
        for suf in ("s", "x", "e", "es"):
            if word.endswith(suf) and word[: -len(suf)] in lexicon:
                stem = word[: -len(suf)]
                if suf in ("e", "es") and not stem.endswith(("é", "i", "u")):
                    continue
                base = lexicon[stem]
                break
        if base is None:
            # Mot probablement anglais (plus courant en anglais qu'en français) : on l'écarte.
            if not FRENCH_MARK.search(word) and en_cb.get(word, 10 ** 6) < fr_cb[word]:
                continue
            base = encode(g2p(word))
            if base is None:
                continue
            added_g2p += 1
        entries[word] = (r, base)

    # Mots du lexique absents des fréquences : à la fin, par ordre alphabétique.
    tail = sorted(w for w in lexicon if w not in entries)
    big = 10 ** 7
    for i, w in enumerate(tail):
        entries[w] = (big + i, lexicon[w])

    for w, p in OVERRIDES.items():
        if w in entries:
            entries[w] = (entries[w][0], p)
    for w in list(entries):
        if w in REMOVE or (len(w) == 1 and w not in KEEP_SINGLE):
            del entries[w]

    ordered = sorted(entries.items(), key=lambda x: x[1][0])
    rejected = spell_rejected([w for w, _ in ordered])
    print(f"{len(rejected)} mots hors dictionnaire orthographique (exclus des suggestions)", file=sys.stderr)
    lines = []
    for w, (r, p) in ordered:
        lines.append(f"{w}\t{p}\tx" if w in rejected else f"{w}\t{p}")
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"{len(lines)} mots ({added_g2p} via G2P) -> {OUT} ({os.path.getsize(OUT) // 1024} Ko)", file=sys.stderr)


if __name__ == "__main__":
    main()
