// Tests for the speech queue against simulated browser engines with their known quirks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Core } from './load-core.mjs';

// Manual clock, so that delays and retries run instantly and in order.
function clock() {
  let now = 0;
  let id = 0;
  const jobs = new Map();
  return {
    now: () => now,
    later: (fn, ms) => { jobs.set(++id, { fn, at: now + ms }); return id; },
    clear: (key) => jobs.delete(key),
    run(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        jobs.delete(next[0]);
        now = next[1].at;
        next[1].fn();
      }
      now = end;
    },
  };
}

// iPhone: until a word was spoken directly inside a tap, anything else stays stuck in the queue.
// With dropsAfterCancel, speak() right after cancel() is swallowed as well.
function iphone({ dropsAfterCancel = false } = {}) {
  const time = clock();
  const heard = [];
  let tapping = false;
  let unlocked = false;
  let cancelledAt = -1;
  const synth = {
    speaking: false, pending: false, paused: false,
    speak(u) {
      if (dropsAfterCancel && cancelledAt === time.now()) return;
      if (synth.pending || synth.speaking) return;
      if (!tapping && !unlocked) { synth.pending = true; return; }
      unlocked = true;
      synth.speaking = true;
      heard.push(u.text);
      time.later(() => u.onstart?.(), 50);
      time.later(() => { synth.speaking = false; }, 700);
    },
    cancel() { synth.pending = false; synth.speaking = false; cancelledAt = time.now(); },
    resume() { synth.paused = false; },
  };
  const speaker = Core.createSpeaker({ synth, apple: true, ...time });
  const tap = (action) => { tapping = true; speaker.unlock(); action(); tapping = false; };
  return { speaker, tap, heard, time, synth };
}

const word = (text) => () => ({ text });

test('iPhone: Listen works although a card tried to speak at app start', () => {
  const { speaker, tap, heard, time } = iphone();
  speaker.speak(word('auto'));
  time.run(2000);
  tap(() => speaker.speak(word('tapped')));
  time.run(3000);
  assert.deepEqual(heard, ['tapped']);
});

test('iPhone: a jammed queue is cleared by the next tap', () => {
  const { speaker, tap, heard, time, synth } = iphone();
  synth.pending = true;
  tap(() => speaker.speak(word('tapped')));
  time.run(3000);
  assert.deepEqual(heard, ['tapped']);
});

test('iPhone: a word swallowed after cancel is repeated once', () => {
  const { speaker, tap, heard, time } = iphone({ dropsAfterCancel: true });
  tap(() => speaker.speak(word('one')));
  time.run(300);
  tap(() => speaker.speak(word('two')));
  time.run(5000);
  assert.deepEqual(heard, ['one', 'two']);
});

test('iPhone: leaving the view also cancels a pending repeat', () => {
  const { speaker, tap, heard, time } = iphone({ dropsAfterCancel: true });
  tap(() => speaker.speak(word('one')));
  time.run(300);
  tap(() => speaker.speak(word('two')));
  speaker.stop();
  time.run(5000);
  assert.deepEqual(heard, ['one']);
});

test('other browsers: a word after a cancel is queued with a short delay', () => {
  const time = clock();
  const calls = [];
  const synth = { speaking: true, pending: false, speak: (u) => calls.push([u.text, time.now()]), cancel() { synth.speaking = false; } };
  const speaker = Core.createSpeaker({ synth, apple: false, ...time });
  speaker.unlock();
  speaker.speak(word('a'));
  time.run(500);
  speaker.speak(word('b'));
  time.run(5000);
  assert.deepEqual(calls, [['a', 80], ['b', 500]]);
});
