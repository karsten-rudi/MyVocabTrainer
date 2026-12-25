# Architecture

## Overview

One HTML file without runtime dependencies. `build.mjs` embeds the Greek word list into
`src/template.html` and writes the same app twice: `MyVocabTrainer.html` to open locally, and `site/`
for web hosting, which adds what a phone needs to install it and use it offline.

| Part | Responsibility |
|---|---|
| `src/template.html`, `<style>` | Layout and themes. Each course theme only overrides `--bg1`, `--bg2`, `--accent`, `--glow`. |
| `src/template.html`, `<script id="core">` | `Core`: all rules as functions without DOM or storage (comparison, import, Leitner, rounds, statistics, state cleaning, backup, voice ranking, speech queue, interface texts). The speech engine and the clock are passed in. |
| `src/template.html`, `<script id="app">` | Rendering, `localStorage`, speech, sound. Contains no learning rules. |
| `src/template.html`, `<script id="seed">` | Placeholder for the Greek list. |
| `src/hosted/` | Only for `site/`: extra head tags, manifest, icons (rendered from `icon.svg`) and service worker. |
| `data/greek.json` | Cleaned seed list. `data/greek.duolingo-export.json` is the untouched original. |
| `test/*.test.mjs` | `node --test`. `load-core.mjs` extracts the script blocks from the built file, so the tests run what ships. `site.test.mjs` checks `site/`, `speech.test.mjs` the speech queue. |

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

## Hosting and deployment

- Address: https://karsten-rudi.github.io/MyVocabTrainer/. The repository is public because GitHub Pages
  requires that on the free plan. Commits use the GitHub no-reply address; after a fresh clone, set it
  again with `git config user.email`.
- `.github/workflows/pages.yml` runs the tests, builds `site/` and publishes it to GitHub Pages on every
  push to `main`. `site/` is generated and not committed.
- `sw.js` stores all files under a version derived from their content and answers from that copy. A new
  release is loaded in the background and appears at the next start.
- All paths are relative, because Pages serves the app under `/MyVocabTrainer/`.
- `localStorage` belongs to the origin `karsten-rudi.github.io`, which all Pages projects of the account
  share; keys and caches therefore carry a `myvocabtrainer` prefix.

## Decisions

- **Quiz and pairs never show two words sharing a meaning** (e.g. the three forms of "red"), because
  more than one option would be right.
- **No matching voice means no speech.** Browsers otherwise read Greek with an English voice.
- **Voice names are matched by fragments, in Latin and localized spelling.** The readium/speech list
  has "Microsoft Athina Online", while Edge on Windows reports "Microsoft Αθηνά Online".
- **Voices are polled for three seconds** in addition to `voiceschanged`, which not every browser fires.
- **Speech goes through `Core.createSpeaker`**, which holds the browser workarounds and is tested against a
  simulated iPhone engine. Nothing is spoken before the first tap, because on iPhones such an attempt can
  jam the queue. Apple browsers (recognized by `navigator.vendor`) get `speak()` directly inside the tap and
  one repeat if it does not start within 1.2 seconds; others get an 80 ms delay after a cancel, because Chrome can swallow the next utterance.
- **Silent mode is not overridden.** Safari's `navigator.audioSession` could make the sound effects ignore it,
  while its effect on speech is unclear.
- **Cards and quiz mix both directions by default**, because each direction has its own due dates and a fixed
  direction would hide half of the due words.
- **User data is only inserted as text nodes**, never as HTML, so an imported list cannot inject code.
- **Rejected:** web fonts and CDNs (offline use), cloud speech with API keys, sync server, npm packages,
  hosting on the NAS (GitHub Pages needs no maintenance).

## Environment limits

- Silent mode on an iPhone can mute speech. A web page cannot detect that, so the speech settings mention it.
- Storage for local files is up to the browser. If writing fails, the app shows a permanent warning.
- iOS does not run scripts in the file preview, which is why the web version exists.
- Safari can delete website data after 7 days of Safari use without a visit. Installed apps count their
  own days of use, so the README tells users to install first.
- On touch devices a backup is exported through the share sheet when the browser can share the file,
  otherwise as a download.
