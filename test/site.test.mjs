// Tests for the hosted, installable version that build.mjs writes to site/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { html } from './load-core.mjs';

const site = (name) => readFileSync(new URL(`../site/${name}`, import.meta.url));
const text = (name) => site(name).toString('utf8');
const pngSize = (name) => { const b = site(name); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

test('the hosted page is the same app plus manifest, icon and service worker', () => {
  const page = text('index.html');
  assert.match(page, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(page, /<link rel="apple-touch-icon" href="icon-180\.png">/);
  assert.match(page, /serviceWorker\.register\('sw\.js'\)/);
  const app = (s) => s.slice(s.indexOf('<body>'));
  assert.equal(app(page), app(html));
});

test('the single file stays free of hosting parts', () => {
  assert.doesNotMatch(html, /serviceWorker|rel="manifest"|<!--HOSTED-->/);
});

test('the manifest installs with relative paths and existing icons', () => {
  const m = JSON.parse(text('manifest.webmanifest'));
  assert.equal(m.name, 'MyVocabTrainer');
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.equal(m.scope, './');
  for (const icon of m.icons) assert.equal(pngSize(icon.src), icon.sizes);
  assert.ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  assert.equal(pngSize('icon-180.png'), '180x180');
});

test('the service worker caches every file of the site under a content version', () => {
  const sw = text('sw.js');
  const files = JSON.parse(sw.match(/const FILES = (\[.*?\]);/)[1]);
  const shipped = readdirSync(new URL('../site/', import.meta.url)).filter((f) => f !== 'sw.js' && f !== 'index.html');
  assert.deepEqual([...files].sort(), ['./', ...shipped].sort());
  assert.match(sw, /const VERSION = '[0-9a-f]{12}';/);
});
