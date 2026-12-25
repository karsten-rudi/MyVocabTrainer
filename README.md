# MyVocabTrainer

A single-file, offline vocabulary trainer for Greek, French and other languages: flip cards, quiz,
pairs, dictation, dictionary and Leitner-box progress, with spoken pronunciation.

## Use it

Web version: https://karsten-rudi.github.io/MyVocabTrainer/

| Device | How |
|---|---|
| iPhone/iPad | Open the address in Safari, then Share - Add to Home Screen. Start the app from its icon. |
| Android | Open the address in Chrome, then menu - Add to Home screen - Install. |
| Windows | Open the address, or double-click `MyVocabTrainer.html`. Microsoft Edge has the best Greek voices (they need internet). |

- **Install first, then learn.** On the iPhone the installed app has its own storage, so progress made
  in Safari does not appear in it. Safari may also delete the data of websites that are not used.
- After the first start the app works offline. A new version is loaded in the background and shown at
  the next start.
- Every device has its own words and progress; nothing is uploaded. Use **Manage - Backup** to save the
  progress or move it to another device.
- Without a Greek voice the app shows how to install one.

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
- `npm run build` - builds `MyVocabTrainer.html` and the web version in `site/`
- A push to `main` tests, builds and publishes the web version (GitHub Actions)

See [docs/architecture.md](docs/architecture.md) for the design and [prd.md](prd.md) for the
requirements.
