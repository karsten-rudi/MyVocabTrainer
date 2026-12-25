# MyVocabTrainer

A single-file, offline vocabulary trainer for Greek, French and other languages: flip cards, quiz,
pairs, dictation, dictionary and Leitner-box progress, with spoken pronunciation.

## Use it

Open `MyVocabTrainer.html` in a browser. No server, no install, no account.

| Device | How |
|---|---|
| Windows | Double-click the file. Microsoft Edge has the best Greek voices (needs internet for them). |
| Android | Copy the file to the phone and open it with a browser. Install the Greek voice in the Google Text-to-speech settings. Not yet tested on a real phone. |
| iPhone/iPad | The Files preview does not run the app, and Safari reportedly cannot open local HTML files. It needs a web address (hosting) or a third-party HTML viewer app. |

Progress is stored in the browser that opened the file. If the file is moved or opened in another
browser, use **Manage - Backup** to carry the progress over. The app warns if the browser does not
save data at all.

## Update the vocabulary

**Manage - Import words**: choose the Duolingo export (`[{"word": "...", "translation": "..."}]`) or
paste it. It goes into the language selected in the header. New words are added, changed translations
are updated (this also overwrites cleaned or edited translations), progress is kept.

Another language: **Manage - Add a language**, then import its list.

## Learning rules

- Boxes 1-5 with 1, 2, 4, 8 and 16 days until the next review, separately for each direction.
- Right: one box up. Wrong: one box down, again tomorrow. Almost (only accents missing): unchanged.
- Learned: box 5 in both directions.
- "Practice all" ignores the due dates; answers there move the boxes too.

## Development

Needs Node only, no packages.

- `npm test` - builds the file and runs the unit tests
- `npm run build` - builds `MyVocabTrainer.html` from `src/template.html` and `data/greek.json`

See [docs/architecture.md](docs/architecture.md) for the design and [prd.md](prd.md) for the
requirements.
