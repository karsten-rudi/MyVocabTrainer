// Test helper: extracts the pure logic (<script id="core">) and the seed data from the built
// MyVocabTrainer.html, so the tests exercise exactly what ships.
import { readFileSync } from 'node:fs';

export const html = readFileSync(new URL('../MyVocabTrainer.html', import.meta.url), 'utf8');

const block = (id) => {
  const match = html.match(new RegExp(`<script id="${id}"[^>]*>([\\s\\S]*?)</script>`));
  if (!match) throw new Error(`script block "${id}" not found`);
  return match[1];
};

export const Core = new Function(`${block('core')}\nreturn Core;`)();
export const seed = JSON.parse(block('seed'));
export const appSource = block('app');
