// Tests for the Leitner boxes, round building, quiz options, pairs and statistics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Core } from './load-core.mjs';

const T = '2026-03-28';
const rng = () => 0.5;
const words = (n) => Array.from({ length: n }, (_, i) => ({ word: `w${i}`, translation: `t${i}` }));
const course = (n, progress = {}, stats = {}) => ({ words: words(n), progress, stats });

test('dayKey uses the local date and addDays crosses months and DST', () => {
  assert.equal(Core.dayKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(Core.addDays('2026-03-28', 1), '2026-03-29');
  assert.equal(Core.addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(Core.addDays('2026-03-01', -1), '2026-02-28');
});

test('a correct answer moves up one box with intervals 1, 2, 4, 8, 16', () => {
  let card;
  const due = [];
  for (let i = 0; i < 6; i++) {
    card = Core.nextCard(card, 'right', T);
    due.push([card.box, card.due]);
  }
  assert.deepEqual(due, [
    [1, '2026-03-29'], [2, '2026-03-30'], [3, '2026-04-01'], [4, '2026-04-05'], [5, '2026-04-13'], [5, '2026-04-13'],
  ]);
});

test('a wrong answer moves down one box, never below 1, due the next day', () => {
  assert.deepEqual(Core.nextCard({ box: 4, due: T }, 'wrong', T), { box: 3, due: '2026-03-29' });
  assert.deepEqual(Core.nextCard({ box: 1, due: T }, 'wrong', T), { box: 1, due: '2026-03-29' });
  assert.deepEqual(Core.nextCard(undefined, 'wrong', T), { box: 1, due: '2026-03-29' });
});

test('almost leaves the card as it is', () => {
  assert.deepEqual(Core.nextCard({ box: 3, due: T }, 'almost', T), { box: 3, due: T });
  assert.equal(Core.nextCard(undefined, 'almost', T), undefined);
});

test('answer updates only the asked direction, statistics and points', () => {
  const c = course(3);
  Core.answer(c, 'w0', 'fwd', 'right', T, 10);
  assert.deepEqual(c.progress, { w0: { fwd: { box: 1, due: '2026-03-29' } } });
  assert.deepEqual(c.stats[T], { right: 1, wrong: 0, almost: 0, rounds: 0, introduced: 1, points: 10 });
  Core.answer(c, 'w0', 'rev', 'wrong', T, 10);
  assert.equal(c.progress.w0.rev.box, 1);
  assert.equal(c.stats[T].introduced, 1);
  assert.equal(c.stats[T].points, 10);
  assert.equal(Core.points(c), 10);
});

test('learned needs box 5 in both directions', () => {
  const five = { box: 5, due: T };
  const c = course(3, { w0: { fwd: five, rev: five }, w1: { fwd: five, rev: { box: 4, due: T } } });
  assert.equal(Core.learnedCount(c), 1);
  assert.deepEqual(Core.boxCounts(c, 'fwd'), [1, 0, 0, 0, 0, 2]);
  assert.deepEqual(Core.boxCounts(c, 'rev'), [1, 0, 0, 0, 1, 1]);
});

const build = (c, extra = {}) => Core.buildRound(c, { dirs: ['fwd'], today: T, size: 20, newPerDay: 10, rng, ...extra });

test('a round takes due words first: earliest date, then lowest box, then new words', () => {
  const c = course(6, {
    w1: { fwd: { box: 3, due: T } },
    w2: { fwd: { box: 1, due: T } },
    w3: { fwd: { box: 5, due: '2026-03-20' } },
    w4: { fwd: { box: 1, due: '2026-03-29' } },
  });
  assert.deepEqual(build(c).map((i) => i.word).slice(0, 3), ['w3', 'w2', 'w1']);
  assert.deepEqual(build(c).map((i) => i.word).slice(3).sort(), ['w0', 'w5']);
});

test('new words respect the daily limit across directions', () => {
  const c = course(30);
  assert.equal(build(c).length, 10);
  for (let i = 0; i < 4; i++) Core.answer(c, `w${i}`, 'fwd', 'right', T, 0);
  assert.equal(build(c).length, 6);
  const rev = build(c, { dirs: ['rev'] }).map((i) => i.word);
  assert.equal(rev.length, 10);
  assert.deepEqual(rev.slice(0, 4).sort(), ['w0', 'w1', 'w2', 'w3']);
});

test('practice all ignores due dates and the new-word limit', () => {
  const c = course(30, { w0: { fwd: { box: 2, due: '2026-05-01' } } });
  assert.equal(build(c, { all: true, size: 50 }).length, 30);
  assert.equal(build(c, { all: true, size: 5 }).length, 5);
});

test('a mixed round asks each word once, in the direction that is due', () => {
  const c = course(1, { w0: { fwd: { box: 2, due: '2026-05-01' }, rev: { box: 2, due: T } } });
  assert.deepEqual(build(c, { dirs: ['fwd', 'rev'] }), [{ word: 'w0', dir: 'rev' }]);
  assert.equal(build(course(8), { dirs: ['fwd', 'rev'] }).length, 8);
});

test('dueSummary counts words, not directions', () => {
  const c = course(20, {
    w0: { fwd: { box: 1, due: T }, rev: { box: 1, due: T } },
    w1: { fwd: { box: 1, due: '2026-03-29' }, rev: { box: 2, due: '2026-03-30' } },
    w2: { fwd: { box: 1, due: '2026-03-29' } },
  }, { [T]: { introduced: 3 } });
  assert.deepEqual(Core.dueSummary(c, T, 10), { reviews: 2, fresh: 7, tomorrow: 1 });
});

test('quiz options hold one right answer and no ambiguous distractor', () => {
  const list = [
    { word: 'κόκκινος', translation: 'red' }, { word: 'κόκκινη', translation: 'red, ruby' },
    { word: 'a', translation: '1' }, { word: 'b', translation: '2' }, { word: 'c', translation: '3' },
    { word: 'c2', translation: '3' },
  ];
  for (const dir of ['fwd', 'rev']) {
    for (let i = 0; i < 50; i++) {
      const options = Core.quizOptions(list, 'κόκκινος', Math.random);
      assert.equal(options.length, 4, dir);
      assert.equal(options.filter((o) => o.word === 'κόκκινος').length, 1);
      assert.ok(!options.some((o) => o.word === 'κόκκινη'));
      assert.equal(new Set(options.map((o) => o.translation)).size, 4);
    }
  }
});

test('pairs never contain two words with the same meaning', () => {
  const c = { words: [{ word: 'a', translation: 'x' }, { word: 'b', translation: 'x, y' }, ...words(8)], progress: {}, stats: {} };
  for (let i = 0; i < 50; i++) {
    const pairs = Core.pickPairs(c, { today: T, count: 6, rng: Math.random });
    assert.equal(pairs.length, 6);
    assert.ok(!(pairs.some((p) => p.word === 'a') && pairs.some((p) => p.word === 'b')));
  }
});

test('streak counts consecutive days with a finished round', () => {
  const day = (rounds) => ({ rounds });
  const stats = { '2026-03-25': day(1), '2026-03-26': day(2), '2026-03-27': day(1) };
  assert.equal(Core.streak({ stats }, T), 3);
  assert.equal(Core.streak({ stats: { ...stats, [T]: day(1) } }, T), 4);
  assert.equal(Core.streak({ stats: { ...stats, [T]: day(0) } }, T), 3);
  assert.equal(Core.streak({ stats }, '2026-03-29'), 0);
});

test('lastDays returns the days in order with zeros for gaps', () => {
  const week = Core.lastDays({ stats: { [T]: { right: 3, wrong: 1 } } }, T, 7);
  assert.equal(week.length, 7);
  assert.deepEqual(week[0], { day: '2026-03-22', right: 0, wrong: 0, almost: 0 });
  assert.deepEqual(week[6], { day: T, right: 3, wrong: 1, almost: 0 });
});

test('searchWords matches word and translation without accents, filters and sorts', () => {
  const c = {
    words: [{ word: 'ώρα', translation: 'time' }, { word: 'άλογο', translation: 'horse' }, { word: 'γάτα', translation: 'cat' }],
    progress: { 'γάτα': { fwd: { box: 2, due: T } }, 'ώρα': { fwd: { box: 5, due: T }, rev: { box: 5, due: T } } },
    stats: {},
  };
  const find = (o) => Core.searchWords(c, { query: '', filter: 'any', sort: 'alpha', lang: 'el-GR', ...o }).map((w) => w.word);
  assert.deepEqual(find({}), ['άλογο', 'γάτα', 'ώρα']);
  assert.deepEqual(find({ query: 'ΑΛΟΓ' }), ['άλογο']);
  assert.deepEqual(find({ query: 'Cat' }), ['γάτα']);
  assert.deepEqual(find({ filter: 'new' }), ['άλογο']);
  assert.deepEqual(find({ filter: '2' }), ['γάτα']);
  assert.deepEqual(find({ filter: 'learned' }), ['ώρα']);
  assert.deepEqual(find({ sort: 'box' }), ['άλογο', 'γάτα', 'ώρα']);
});
