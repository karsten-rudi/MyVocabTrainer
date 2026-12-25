# Architecture

## Overview

One HTML file without runtime dependencies. `build.mjs` embeds the Greek word list into
`src/template.html` and writes `MyVocabTrainer.html`, which is the only file a user needs.

| Part | Responsibility |
|---|---|
| `src/template.html`, `<style>` | Layout and themes. Each course theme only overrides `--bg1`, `--bg2`, `--accent`, `--glow`. |
| `src/template.html`, `<script id="core">` | `Core`: all rules as functions without DOM or storage (comparison, import, Leitner, rounds, statistics, state cleaning, backup, voice ranking, interface texts). |
| `src/template.html`, `<script id="app">` | Rendering, `localStorage`, speech, sound. Contains no learning rules. |
| `src/template.html`, `<script id="seed">` | Placeholder for the Greek list. |
| `data/greek.json` | Cleaned seed list. `data/greek.duolingo-export.json` is the untouched original. |
| `test/*.test.mjs` | `node --test`. `load-core.mjs` extracts the script blocks from the built file, so the tests run what ships. |

`MyVocabTrainer.html` is committed because it is the deliverable. Never edit it by hand.

## Data model

`localStorage` key `myvocabtrainer.state`:

```
{ activeId,
  settings: { uiLang, sound, roundSize, newPerDay, almostIsWrong, quizTimer },
  courses: [ { id, name, lang, transLang, theme,
    words: [ { word, translation } ],
    progress: { <word>: { fwd: { box, due }, rev: { box, due } } },
    stats: { <YYYY-MM-DD>: { right, wrong, almost, rounds, introduced, points } },
    settings: { voice, rate, slowRate, autoSpeak } } ] }
```

- `fwd` is target language to translation, `rev` the opposite. Dictation uses `rev`.
- A missing card means box 0 (new). Days are local calendar days.
- `introduced` counts first-time words per day and enforces the daily limit of new words. A word
  already started in one direction is due in the other without using up that limit.
- Everything read from storage or a backup passes through `Core.cleanState`, which repairs or drops
  invalid parts. Unreadable data is copied to `myvocabtrainer.damaged` and the app starts from the seed.
- A backup is `{ app, formatVersion, exportDate, state }`. Raise `FORMAT_VERSION` when the state shape
  changes incompatibly, and add a conversion for the old version.

## Decisions

- **Quiz and pairs never show two words sharing a meaning** (e.g. the three forms of "red"), because
  more than one option would be right.
- **No matching voice means no speech.** Browsers otherwise read Greek with an English voice.
- **Voice names are matched by fragments, in Latin and localized spelling.** The readium/speech list
  has "Microsoft Athina Online", while Edge on Windows reports "Microsoft Αθηνά Online".
- **Voices are polled for three seconds** in addition to `voiceschanged`, which not every browser fires.
- **Speech restarts are delayed 80 ms after a cancel**, because Chrome can swallow the next utterance;
  otherwise `speak()` is called directly, since iOS requires it inside the tap.
- **User data is only inserted as text nodes**, never as HTML, so an imported list cannot inject code.
- **Rejected:** web fonts and CDNs (offline use), cloud speech with API keys, sync server, npm packages.

## Environment limits

- Storage for local files is up to the browser. If writing fails, the app shows a permanent warning.
- iOS does not run scripts in the file preview; the app needs to be hosted there.
