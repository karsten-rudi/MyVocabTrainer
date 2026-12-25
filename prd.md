# MyVocabTrainer - Product Requirements

Status: implemented (version 1.0.0), in use on iPhone and Android.
Web version: https://karsten-rudi.github.io/MyVocabTrainer/
Repository: https://github.com/karsten-rudi/MyVocabTrainer (public)
Local folder: `C:\Datastore\Claude\Code\MyVocabTrainer`

## 1. Goal

### 1.1. Goals
A small, self-contained vocabulary trainer that runs as **one HTML file** on any phone, tablet or
desktop browser and works offline, with no account and no server-side logic. Phones install it from a
web address; on a desktop the file can also be opened directly. It helps memorize vocabulary exported
from Duolingo (first Greek, later French and others) through several practice modes, spoken
pronunciation, and Leitner-box based progress tracking.

### 1.2. Non-goals
Multiuser capabilities are not intended (each person uses the app on their own device, with separate words and progress)
Running in parallel across multiple devices with sync between is not wanted

## 2. Users and context

- Main learner: Karsten, learning Greek and French in parallel, on an iPhone and a PC.
- A second learner uses the app on an Android phone with an own word list, fully independent.
- Vocabulary comes from Duolingo exports and is updated from time to time.
- Used mainly on a phone, also on desktop.

## 3. Delivery and platform

| Topic | Decision |
|---|---|
| Web version | The same app on GitHub Pages, installable on the iPhone and Android home screen, works offline after the first start. New versions load in the background and appear at the next start. |
| Distribution | One self-contained `MyVocabTrainer.html` (all CSS, JS and seed data inlined). For opening locally on a desktop; iPhones cannot open local HTML files. |
| Network | Works fully offline. No CDN fonts or scripts - system font stack only. Speech may use online voices where the browser provides them (e.g. Edge "Natural" voices). |
| Storage | Browser `localStorage`, per device and per browser. On the iPhone the installed app and Safari have separate storage, so the app is installed before learning starts. |
| Cross-device | Manual: export a backup JSON file, import it on another device. No sync server. |
| Browsers | Current Chrome/Edge/Firefox/Samsung Internet on Android, Safari on iOS/iPadOS, Chrome/Edge/Firefox on Windows. |
| Layout | Mobile first, responsive up to desktop; touch-friendly targets. |

## 4. Architecture (same pattern as `C:\Users\Karsten\vocab-trainer`, fresh code)

- `src/template.html` - the app source: styles, pure logic in `<script id="core">`, UI in
  `<script id="app">`, and a `<script id="seed" type="application/json">` placeholder.
- `src/hosted/` - what only the web version needs: manifest, icons, service worker, extra head tags.
- `data/greek.json` - the cleaned Greek seed vocabulary (section 15), embedded in the app.
- `build.mjs` - Node script, no dependencies; inlines the seed data into the template and writes
  `MyVocabTrainer.html` and the web version in `site/`.
- `.github/workflows/pages.yml` - tests, builds and publishes the web version on every push to `main`.
- `test/*.test.mjs` - unit tests with the built-in `node --test` runner; they extract the `core`
  block from the built file and test the pure logic, the web version and the speech queue.
- No npm dependencies, no framework, no bundler. Node is only needed for build and tests.
- Development follows TDD: core logic test-first; UI verified in a real browser (desktop and
  mobile viewport).
- `docs/architecture.md` describes the design and is kept current.

## 5. Languages and vocabulary lists

- Several languages ("courses") side by side, each with its **own word list, own progress and own
  settings** (voice, speech rate).
- Course switcher in the header; the last used course is restored on start.
- A course has: display name, target language code (BCP 47, e.g. `el-GR`, `fr-FR`), translation
  language label (e.g. English for the Greek Duolingo list, German if a French list is in German),
  theme color.
- Per-course theme colors (accent and background change with the active course; e.g. Greek blue,
  French blue/red).
- Greek ships as the built-in seed course; further courses are added in the app ("Add a
  language") and filled by import.
- Courses can be renamed and deleted (with confirmation).

## 6. Vocabulary import and update

- Import format: the Duolingo export, a JSON array of `{ "word": "...", "translation": "..." }`.
  Also accept `translations` as an array. Input by file picker or paste.
- Validation: reject non-JSON, non-arrays and empty lists with a clear message; skip entries
  without `word` or translation and report how many; trim whitespace.
- Re-import **merges** into the active course:
  - new words are added (start in box 0, "new"),
  - changed translations are updated,
  - existing progress is kept,
  - words missing from the new file stay in the list.
- After import, show a summary: added / updated / unchanged.
- Word identity is the target-language word (trimmed, case kept as exported).
- Translations are kept as imported (comma-separated meanings). Where an answer in the translation
  language is checked, any one of the comma-separated meanings counts as correct.

## 7. Practice modes

Common to all modes: a round draws words prioritized by Leitner due date and lowest box (see 8);
the course can also be practiced freely ("practice all") outside the due list. Answers given there move
the boxes too. If nothing more is due in the chosen direction, the app offers the other one.

### 7.1 Flashcards
- 3D flip card. Front: word in one direction; back: the other side.
- **Both directions**: target -> translation and translation -> target (selectable; default mixed).
- Speech button on the card: play the target-language word at normal and slow speed; the target
  word is spoken automatically when it is shown (setting, on by default), but never before the first tap
  after opening the app.
- Self-grading after flipping: "I knew it" / "I didn't" - moves the card in its Leitner box.
- Previous / next navigation; swipe on touch devices.

### 7.2 Quiz (multiple choice)
- Four options, one correct; distractors drawn from the same course, never with a meaning of the asked word.
- Both directions (selectable; default mixed), each with its own Leitner box.
- Immediate feedback (correct / wrong + right answer), word spoken after answering.
- Optional 12 second countdown timer (setting, off by default).
- Moves the card in its Leitner box.

### 7.3 Pairs (matching)
- Grid of six target words and their six translations, shuffled; tap one of each to match.
- No two words of a grid share a meaning.
- Correct pairs are marked; wrong pairs shake. Target word spoken on selection.
- Warm-up game: earns points/statistics but **does not move Leitner boxes**.

### 7.4 Dictation
- The target word is **spoken only** (replay at normal and slow speed); a hint button reveals the
  translation on demand.
- The learner types the word in the target language.
- On-screen helper keys for characters not on the device keyboard: for Greek all letters plus
  accented vowels (ά έ ή ί ό ύ ώ ϊ ϋ ΐ ΰ) and final sigma (ς); for French é è ê ë à â ç î ï ô û ù œ.
- Checking: case-insensitive, whitespace-trimmed.
  - exact -> correct, card moves up,
  - differs only in accents / final sigma -> **"almost"**: shown with the correct spelling, card
    stays in its box (setting: count "almost" as wrong),
  - otherwise -> wrong, card moves down.
- "Reveal" gives up the word (counts as wrong).

### 7.5 Dictionary
- Searchable list of all words of the active course; search is accent- and case-insensitive and
  matches word and translation.
- Each entry shows word, translation, speech button and a progress indicator (Leitner box per
  direction).
- Filter by box (new, 1-5, learned); sort alphabetically or by box.
- Edit a translation or delete a word (with confirmation).

## 8. Leitner system

- Boxes per word **and per direction** (target -> translation, translation -> target). Dictation
  shares the translation -> target box.
- Box 0 = new (never answered). Boxes 1-5 with review intervals of **1, 2, 4, 8, 16 days**.
- First answer of a new word, right or wrong -> box 1.
- Correct answer -> up one box (max 5), next review after the box interval.
- **Wrong answer -> down one box** (min 1), due again the next day.
- "Almost" in dictation -> box unchanged (unless configured as wrong).
- Due today = words whose next review date is today or earlier, plus new words up to a daily
  limit of new words (setting, default 10). A word started in one direction is due in the other as well,
  without counting as new again.
- A word counts as **learned** when it is in box 5 in both directions.
- Round size: setting, **default 20 words**.

## 9. Progress display

- Header progress bar: learned words / total words of the active course, in percent.
- Progress view:
  - words per box (bar per box 0-5) for each direction,
  - due today / due tomorrow counts,
  - answers right / wrong over the last 7 days,
  - current daily streak (days in a row with at least one round).
- Points as light motivation (as in the Christmas example), shown in the header.

## 10. Speech output (text-to-speech)

Web Speech API (`speechSynthesis`) only - free, no API keys.

- Voices load asynchronously: query `getVoices()` initially and again on `voiceschanged`.
- Language matching normalizes voice `lang` values (lowercase, `_` -> `-`, prefix match), because
  some Android browsers report `el_GR` or other variants.
- Per-language preference list, best first. Greek (per readium/speech voice data; Edge also reports
  localized names such as `Microsoft Αθηνά Online`, which are recognized too):
  1. `Microsoft Athina Online (Natural) - Greek (Greece)` / `Microsoft Nestoras Online (Natural) - Greek (Greece)` (Edge, online, very high quality)
  2. `Google Ελληνικά (Natural)` and its Android alternate names (Android, ChromeOS, high quality)
  3. `Melina` / `Nikos` (iOS, iPadOS, macOS)
  4. `Microsoft Stefanos - Greek (Greece)` (Windows)
  5. any other voice whose language starts with `el`
- A similar preference list for French.
- Settings per course: voice picker (all voices for the course language), speech rate slider,
  "slow" rate, auto-speak on/off, test button with a sample sentence.
- If no voice for the course language exists: a visible warning with install hints (Android:
  Settings -> Google Text-to-speech -> install Greek; iOS: Settings -> Accessibility -> Spoken
  Content -> Voices -> Greek; Windows: Settings -> Time & language -> Speech -> add Greek). Note that
  Chrome on Android may silently fall back to English when the language pack is missing. The app never
  speaks with a voice of another language.
- iPhone/iPad: speech starts directly with the tap and is repeated once if it does not start. Silent mode
  can mute it, which the app cannot detect; the speech settings show a note about it.
- Keep utterances short (single words/phrases); cancel the previous utterance before speaking.

## 11. Interface

- Interface language switchable **English / German** in settings (default: browser language,
  fallback English). Imported vocabulary is never translated.
- Visual style based on the provided Christmas example (glass header, gold/accent pills, white
  cards with strong rounded corners, 3D flip cards, gentle animations, toasts) without the
  Christmas theme, recolored per course.
- Navigation tabs: Cards, Quiz, Pairs, Dictation, Dictionary, Progress, Manage.
- Manage: import words, add/rename/delete language, backup export/restore, settings.
- Sound effects (short tones for right/wrong) with a mute toggle.
- Respects `prefers-reduced-motion`.

## 12. Backup and restore

- Export: one JSON file containing all courses, word lists, progress, statistics and settings,
  with a format version and export date. File name `vocab-backup-YYYY-MM-DD.json`.
  Touch devices use the share sheet (e.g. "Save to Files") where available, otherwise a download.
- Restore: replaces all data after confirmation; validates the format version.

## 13. Non-functional requirements

- Single file works from `file://` on desktop; phones use the web version.
- Starts in under 1 second with ~1,000 words per course; storage stays well within `localStorage`
  limits for several courses of a few thousand words.
- No data leaves the device (except text sent to an online voice by the browser itself, e.g. Edge
  Natural voices).
- Robust against corrupted storage (fall back to seed with a warning, never crash).
- A permanent warning appears if the browser does not save data.

## 14. Out of scope

- Server, accounts, automatic sync.
- Paid / API-key cloud speech (Azure, Google Cloud).
- Speech recognition (pronunciation scoring).
- Grammar data (genders, articles, conjugation tables) beyond what the import contains.
- App-store packaging.

## 15. Greek seed cleanup

The Duolingo export contains noise. The Greek seed `data/greek.json` was cleaned once (original export kept as `data/greek.duolingo-export.json` for reference). The import itself
stays as-is for later updates; a re-import merges by word and would bring changed raw translations
back, which can then be edited in the dictionary.

Cleanup rules:
- Remove meaningless fragments: e.g. "ve", "yos", "ons", "didn't", "i'd", "they'll", "wouldn't",
  "da", "Whom do they", "The [women's", "The animal's bread.".
- Remove notes and markers: "+ possessive!", "(n)(nom/acc)", "(masc.)" unless needed to tell
  forms apart.
- Remove pure possessive duplicates when the base meaning is present (e.g. "sun, sun's" -> "sun").
- Remove meanings that are wrong for the entry (e.g. "τρίτη": keep "Tuesday, third"; "σύζυγος":
  "husband, wife"; "έχει": "has"; "επόμενος": "next").
- Normalize casing (month and day names, proper names capitalized: "January", "Thousand" ->
  "thousand").
- Fix the misspelled word "xοσέ" (Latin x) -> "Χοσέ".
- Keep the target-language words otherwise unchanged; at most 3 meanings per entry.
- Give verbs their person ("I eat", "you eat") to tell the forms apart.
- Karsten approved the cleaned list; all changes are in `docs/greek-cleanup-review.md`.

## 16. Decisions

| # | Decision |
|---|---|
| O1 | Dictation shares the translation -> target Leitner box. |
| O2 | Learned = box 5 in both directions. |
| O3 | Round size default 20, configurable; new words per day default 10, configurable. |
| O4 | Greek seed is cleaned up once (section 15). |
| O5 | Points and daily streak shown in the header. |
| O6 | Phones use a web version, because iPhones cannot open local HTML files. |
| O7 | Hosting on GitHub Pages instead of the NAS; the repository is public for that. |
| O8 | Installable and usable offline (PWA), without an app store. |
| O9 | No speech before the first tap, so that Listen works on iPhones. |
