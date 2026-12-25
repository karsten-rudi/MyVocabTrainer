// Builds the app from src/template.html and data/greek.json (the embedded seed vocabulary):
// - MyVocabTrainer.html: the single file to open locally
// - site/: the same app for web hosting, installable and usable offline
// Run with: node build.mjs
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const file = (path) => new URL(path, import.meta.url);
const read = (path) => readFileSync(file(path), 'utf8');

function fill(text, placeholder, value) {
  if (text.split(placeholder).length !== 2) throw new Error(`Expected ${placeholder} exactly once`);
  return text.replace(placeholder, () => value);
}

const seed = JSON.parse(read('./data/greek.json'));
// Escaping "<" keeps the data from closing its script tag; the result is still valid JSON.
const app = fill(read('./src/template.html'), '/*SEED*/', JSON.stringify(seed).replaceAll('<', '\\u003c'));
writeFileSync(file('./MyVocabTrainer.html'), fill(app, '<!--HOSTED-->\n', ''));

const ASSETS = ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const page = fill(app, '<!--HOSTED-->\n', read('./src/hosted/head.html'));
const hash = createHash('sha256').update(page).update(read('./src/hosted/sw.js'));
rmSync(file('./site/'), { recursive: true, force: true });
mkdirSync(file('./site/'));
for (const asset of ASSETS) {
  hash.update(readFileSync(file(`./src/hosted/${asset}`)));
  cpSync(file(`./src/hosted/${asset}`), file(`./site/${asset}`));
}
writeFileSync(file('./site/index.html'), page);
const worker = fill(read('./src/hosted/sw.js'), '/*FILES*/', JSON.stringify(['./', ...ASSETS]));
writeFileSync(file('./site/sw.js'), fill(worker, '/*VERSION*/', hash.digest('hex').slice(0, 12)));
console.log(`Built MyVocabTrainer.html and site/ with ${seed.length} seed words`);
