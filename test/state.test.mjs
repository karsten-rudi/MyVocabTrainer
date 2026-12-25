// Tests for courses, stored state, backups, voice selection and interface texts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Core, seed, appSource } from './load-core.mjs';

const fresh = () => Core.defaultState(seed, 'en');
const code = (fn) => { try { fn(); } catch (e) { return e.code; } return null; };

test('the default state holds the Greek course with the agreed defaults', () => {
  const s = fresh();
  assert.equal(s.courses.length, 1);
  assert.equal(s.courses[0].lang, 'el-GR');
  assert.equal(s.courses[0].words.length, 690);
  assert.equal(s.activeId, s.courses[0].id);
  assert.equal(s.settings.roundSize, 20);
  assert.equal(s.settings.newPerDay, 10);
  assert.equal(s.settings.almostIsWrong, false);
  assert.equal(s.courses[0].settings.autoSpeak, true);
});

test('pickUiLang follows the browser and falls back to English', () => {
  assert.equal(Core.pickUiLang(['de-AT', 'en']), 'de');
  assert.equal(Core.pickUiLang(['el-GR', 'de']), 'de');
  assert.equal(Core.pickUiLang(['el-GR']), 'en');
  assert.equal(Core.pickUiLang(undefined), 'en');
});

test('addCourse keeps lists separate and activates the new course', () => {
  const s = fresh();
  const c = Core.addCourse(s, { name: 'French', lang: 'fr-fr', transLang: 'German', theme: 'indigo' });
  assert.equal(s.activeId, c.id);
  assert.notEqual(c.id, s.courses[0].id);
  assert.equal(c.lang, 'fr-FR');
  assert.deepEqual(c.words, []);
  assert.equal(code(() => Core.addCourse(s, { name: ' ', lang: 'fr' })), 'errName');
  assert.equal(code(() => Core.addCourse(s, { name: 'X', lang: 'not a code' })), 'errLangCode');
  assert.equal(s.courses.length, 2);
});

test('deleteCourse activates another course and keeps the last one', () => {
  const s = fresh();
  const c = Core.addCourse(s, { name: 'French', lang: 'fr-FR', transLang: 'German', theme: 'indigo' });
  Core.deleteCourse(s, c.id);
  assert.equal(s.activeId, s.courses[0].id);
  assert.equal(code(() => Core.deleteCourse(s, s.courses[0].id)), 'errLastCourse');
});

test('deleteWord removes the word and its progress', () => {
  const s = fresh();
  const c = s.courses[0];
  Core.answer(c, 'ήλιος', 'fwd', 'right', '2026-01-01', 1);
  Core.deleteWord(c, 'ήλιος');
  assert.equal(c.words.length, 689);
  assert.deepEqual(c.progress, {});
});

test('a backup restores exactly what was exported', () => {
  const s = fresh();
  Core.answer(s.courses[0], 'ήλιος', 'rev', 'right', '2026-01-01', 10);
  Core.finishRound(s.courses[0], '2026-01-01');
  s.settings.roundSize = 35;
  s.courses[0].settings.voice = 'Melina';
  const text = Core.makeBackup(s, new Date(2026, 0, 2));
  assert.equal(JSON.parse(text).formatVersion, 1);
  assert.equal(JSON.parse(text).exportDate, '2026-01-02');
  assert.deepEqual(Core.readBackup(text), s);
});

test('readBackup rejects foreign files and unknown versions', () => {
  assert.equal(code(() => Core.readBackup('x')), 'errNotJson');
  assert.equal(code(() => Core.readBackup('[]')), 'errNotBackup');
  assert.equal(code(() => Core.readBackup('{"formatVersion":1}')), 'errNotBackup');
  const newer = JSON.stringify({ app: 'MyVocabTrainer', formatVersion: 2, state: fresh() });
  assert.equal(code(() => Core.readBackup(newer)), 'errVersion');
});

test('cleanState repairs damaged data instead of crashing later', () => {
  const s = Core.cleanState({
    activeId: 'gone',
    settings: { roundSize: 'many', newPerDay: -5, uiLang: 'xx', sound: 'yes' },
    courses: [null, {
      id: 'c1', name: 'Greek', lang: 'el-GR', theme: 'nope',
      words: [{ word: 'a', translation: 'b' }, { word: 'a', translation: 'c' }, 5],
      progress: { a: { fwd: { box: 99, due: '2026-01-01' }, rev: 'x' }, ghost: { fwd: { box: 1, due: '2026-01-01' } } },
      stats: { '2026-01-01': { right: 2, wrong: null }, junk: 1 },
      settings: { rate: 50 },
    }],
  });
  const c = s.courses[0];
  assert.equal(s.activeId, 'c1');
  assert.equal(s.settings.roundSize, 20);
  assert.equal(s.settings.newPerDay, 0);
  assert.equal(s.settings.uiLang, 'en');
  assert.deepEqual(c.words, [{ word: 'a', translation: 'b' }]);
  assert.deepEqual(c.progress, {});
  assert.equal(c.stats['2026-01-01'].right, 2);
  assert.equal(c.stats['2026-01-01'].wrong, 0);
  assert.equal(Object.keys(c.stats).length, 1);
  assert.ok(c.settings.rate <= 1.5);
  assert.ok(Core.THEMES.includes(c.theme));
  assert.equal(code(() => Core.cleanState({ courses: [] })), 'errNotBackup');
  assert.equal(code(() => Core.cleanState(null)), 'errNotBackup');
});

const v = (name, lang, extra = {}) => ({ name, lang, voiceURI: name, localService: true, ...extra });

test('rankVoices orders the Greek voices best first', () => {
  const list = [
    v('Microsoft Stefanos - Greek (Greece)', 'el-GR'), v('Other', 'el_GR'), v('Nikos', 'el-GR'), v('Melina', 'el-GR'),
    v('Android Speech Recognition and Synthesis from Google el-gr-x-vfz-local', 'el_GR'),
    v('Microsoft Nestoras Online (Natural) - Greek (Greece)', 'el-GR'),
    v('Microsoft Athina Online (Natural) - Greek (Greece)', 'el-GR'), v('Microsoft David', 'en-US'),
  ];
  assert.deepEqual(Core.rankVoices(list, 'el-GR').map((x) => x.name.match(/Athina|Nestoras|vfz|Melina|Nikos|Stefanos|Other/)[0]),
    ['Athina', 'Nestoras', 'vfz', 'Melina', 'Nikos', 'Stefanos', 'Other']);
});

test('rankVoices accepts odd language tags and never returns another language', () => {
  assert.equal(Core.rankVoices([v('x', 'ell-GRC-f000')], 'el-GR').length, 1);
  assert.equal(Core.rankVoices([v('x', 'EL')], 'el-GR').length, 1);
  assert.equal(Core.rankVoices([v('x', 'en-US'), v('y', '')], 'el-GR').length, 0);
});

test('rankVoices prefers the right region and good voices for French', () => {
  const names = Core.rankVoices([
    v('Amelie', 'fr-CA'), v('Thomas', 'fr-FR'), v('Google français', 'fr-FR'),
    v('Microsoft Denise Online (Natural) - French (France)', 'fr-FR'), v('Unknown', 'fr-FR'),
  ], 'fr-FR').map((x) => x.name);
  assert.deepEqual(names, ['Microsoft Denise Online (Natural) - French (France)', 'Google français', 'Thomas', 'Unknown', 'Amelie']);
});

test('both interface languages define the same texts and placeholders', () => {
  const { en, de } = Core.TEXTS;
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
  const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(en)) assert.deepEqual(holes(de[key]), holes(en[key]), key);
});

test('every text key used by the app exists', () => {
  const used = [...appSource.matchAll(/\bt\('(\w+)'/g)].map((m) => m[1]);
  for (const key of used) assert.ok(key in Core.TEXTS.en, key);
});

test('translate fills placeholders and falls back to the key', () => {
  assert.equal(Core.translate('en', 'importDone', { added: 1, updated: 2, unchanged: 3 }), '1 added, 2 updated, 3 unchanged');
  assert.equal(Core.translate('de', 'missingKey'), 'missingKey');
});

test('rankVoices knows the localized names Edge really reports', () => {
  const first = (names, lang) => Core.rankVoices(names.map((n) => v(n, lang)), lang).map((x) => x.name);
  assert.deepEqual(first(['Microsoft Stefanos - Greek (Greece)', 'Microsoft Νέστορας Online (Natural) - Greek (Greece)',
    'Microsoft Αθηνά Online (Natural) - Greek (Greece)'], 'el-GR').map((n) => n.split(' ')[1]), ['Αθηνά', 'Νέστορας', 'Stefanos']);
  assert.deepEqual(first(['Microsoft Paul - French (France)', 'Microsoft Rémy Multilingue Online (Natural) - French (France)',
    'Microsoft Vivienne Multilingue Online (Natural) - French (France)'], 'fr-FR').map((n) => n.split(' ')[1]), ['Vivienne', 'Rémy', 'Paul']);
});

test('an unknown natural online voice still beats the plain system voices', () => {
  const names = Core.rankVoices([v('Microsoft Stefanos - Greek (Greece)', 'el-GR'), v('Microsoft Neu Online (Natural) - Greek (Greece)', 'el-GR')], 'el-GR');
  assert.match(names[0].name, /Neu/);
});
