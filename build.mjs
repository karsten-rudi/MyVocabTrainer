// Builds the distributable single-file app: embeds data/greek.json as the seed vocabulary
// into src/template.html and writes MyVocabTrainer.html. Run with: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const file = (path) => new URL(path, import.meta.url);
const template = readFileSync(file('./src/template.html'), 'utf8');
const seed = JSON.parse(readFileSync(file('./data/greek.json'), 'utf8'));

const PLACEHOLDER = '/*SEED*/';
if (template.split(PLACEHOLDER).length !== 2) {
  throw new Error('src/template.html must contain the seed placeholder exactly once');
}
// Escaping "<" keeps the data from closing its script tag; the result is still valid JSON.
const json = JSON.stringify(seed).replaceAll('<', '\\u003c');
writeFileSync(file('./MyVocabTrainer.html'), template.replace(PLACEHOLDER, () => json));
console.log(`Wrote MyVocabTrainer.html with ${seed.length} seed words`);
