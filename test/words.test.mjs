// Tests for text comparison, vocabulary import/merge, the seed list and the built file itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Core, seed, html } from './load-core.mjs';

test('fold ignores accents, case, final sigma and repeated spaces', () => {
  assert.equal(Core.fold('  Άλογο  '), 'αλογο');
  assert.equal(Core.fold('αδελφός'), 'αδελφοσ');
  assert.equal(Core.fold('Café  au   lait'), 'cafe au lait');
  assert.equal(Core.fold('sœur'), 'soeur');
});

test('checkAnswer tells exact, almost and wrong apart', () => {
  assert.equal(Core.checkAnswer(' Άλογο ', 'άλογο'), 'exact');
  assert.equal(Core.checkAnswer('l’été', "l'été"), 'exact');
  assert.equal(Core.checkAnswer('ά'.normalize('NFD'), 'ά'), 'exact');
  assert.equal(Core.checkAnswer('αλογο', 'άλογο'), 'almost');
  assert.equal(Core.checkAnswer('αδελφόσ', 'αδελφός'), 'almost');
  assert.equal(Core.checkAnswer('άλογα', 'άλογο'), 'wrong');
  assert.equal(Core.checkAnswer('  ', 'άλογο'), 'wrong');
});

test('meanings splits on commas and shareMeaning finds overlaps', () => {
  assert.deepEqual(Core.meanings('Sun,  the light , '), ['sun', 'the light']);
  assert.equal(Core.shareMeaning('red, ruby', 'Red'), true);
  assert.equal(Core.shareMeaning('red', 'blue'), false);
});

test('parseVocab reads the Duolingo format and translation arrays', () => {
  const r = Core.parseVocab('\uFEFF[{"word":" άλογο ","translation":" horse "},{"word":"chat","translations":["cat","tomcat"]}]');
  assert.deepEqual(r.words, [
    { word: 'άλογο', translation: 'horse' },
    { word: 'chat', translation: 'cat, tomcat' },
  ]);
  assert.equal(r.skipped, 0);
});

test('parseVocab skips unusable entries and counts them', () => {
  const r = Core.parseVocab('[{"word":"","translation":"x"},null,7,{"word":"b"},{"word":"a","translation":"y"}]');
  assert.deepEqual(r.words, [{ word: 'a', translation: 'y' }]);
  assert.equal(r.skipped, 4);
});

test('parseVocab rejects bad input with a reason code', () => {
  const code = (text) => { try { Core.parseVocab(text); } catch (e) { return e.code; } return null; };
  assert.equal(code('nope'), 'errNotJson');
  assert.equal(code('{"word":"x"}'), 'errNotList');
  assert.equal(code('[]'), 'errEmpty');
  assert.equal(code('[{"word":""}]'), 'errEmpty');
});

test('mergeVocab adds, updates and keeps words', () => {
  const old = [{ word: 'a', translation: 'old' }, { word: 'b', translation: 'keep' }, { word: 'c', translation: 'same' }];
  const r = Core.mergeVocab(old, [
    { word: 'a', translation: 'new' }, { word: 'c', translation: 'same' },
    { word: 'd', translation: 'first' }, { word: 'd', translation: 'last' },
  ]);
  assert.deepEqual(r.words, [
    { word: 'a', translation: 'new' }, { word: 'b', translation: 'keep' },
    { word: 'c', translation: 'same' }, { word: 'd', translation: 'last' },
  ]);
  assert.deepEqual([r.added, r.updated, r.unchanged], [1, 1, 1]);
  assert.equal(old[0].translation, 'old');
});

test('helperKeys offers Greek and French keys and derives the rest from the words', () => {
  const el = Core.helperKeys('el-GR', []);
  for (const c of 'αβγδεζηθικλμνξοπρστυφχψωςάέήίόύώϊϋΐΰ') assert.ok(el.includes(c), c);
  assert.deepEqual(Core.helperKeys('fr-FR', []), [...'éèêëàâçîïôûùœ']);
  assert.deepEqual(Core.helperKeys('es-ES', [{ word: 'Niño' }, { word: 'está' }]), ['á', 'ñ']);
});

test('the Greek seed follows the cleanup rules', () => {
  assert.equal(seed.length, 690);
  assert.equal(new Set(seed.map((w) => w.word)).size, seed.length);
  const get = (word) => seed.find((w) => w.word === word)?.translation;
  assert.equal(get('Χοσέ'), 'José');
  assert.equal(get('ήλιος'), 'sun');
  assert.equal(get('τρίτη'), 'Tuesday, third');
  assert.equal(get('έχει'), 'has');
  for (const { word, translation } of seed) {
    assert.ok(translation.trim(), word);
    assert.ok(translation.split(',').length <= 3, word);
    assert.doesNotMatch(translation, /possessive|\(masc|\bve\b|yos|\[/, word);
  }
});

test('the built file is self-contained', () => {
  assert.doesNotMatch(html, /\/\*SEED\*\//);
  assert.doesNotMatch(html, /<link\b|<script[^>]+src=|@import|url\(\s*['"]?https?:/i);
});
