// Tests du moteur phonétique : node tests/lexique.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Lex = require('../app/assets/www/lexique.js');

Lex.load(fs.readFileSync(path.join(__dirname, '..', 'app', 'assets', 'www', 'dict.txt'), 'utf8'));

const syl = (line, mode) => Lex.line(line, mode || 'parle').syl;

// Comptage « parlé »
assert.strictEqual(syl("J'ai marché toute la nuit sous la pluie"), 9);
assert.strictEqual(syl('La belle femme danse dans la rue'), 7);
assert.strictEqual(syl("Qu'est-ce qu'il y a"), 4);
assert.strictEqual(syl('Ils parlent et chantent comme des oiseaux'), 8);
assert.strictEqual(syl('On kiffe la vibe en 2024'), 9);
// Comptage « chanté » : e muets devant consonne
assert.strictEqual(syl('La belle femme danse dans la rue', 'chante'), 10);
assert.strictEqual(syl("J'ai marché toute la nuit sous la pluie", 'chante'), 10);
// h aspiré : pas d'élision
assert.strictEqual(syl('une haine', 'chante'), 3);

// Sons de fin
assert.strictEqual(Lex.line('mon amour').rime, 'uR');
assert.strictEqual(Lex.display(Lex.line('le soleil').rime), 'èille');
assert.strictEqual(Lex.line('[Refrain]').section, 'Refrain');

// Schéma de rimes
const letters = Lex.scheme(['Le soleil', 'La nuit', 'Mon réveil', 'La pluie'].map((l) => Lex.line(l)))
  .map((x) => x.letter).join('');
assert.strictEqual(letters, 'ABAB');

// Rimes
const r = Lex.rhymes('amour');
const all = (id) => r.groups.find((g) => g.id === id).items.map((x) => x.w);
assert.ok(all('suff').includes('toujours'));
assert.ok(all('riche').includes('humour'));
assert.ok(!all('suff').includes('zemmour'), 'les noms propres sont filtrés');
assert.ok(Lex.rhymes('kiffer').groups.find((g) => g.id === 'suff').items.some((x) => x.w === 'café'));
assert.strictEqual(Lex.numberToWords(93), 'quatre-vingt-treize');

console.log('lexique : tous les tests passent');
