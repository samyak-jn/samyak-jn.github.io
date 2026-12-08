import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKIP = new Set(['release-gate', 'docs', 'node_modules', 'tests']);

const LEGACY = [
  ...['layout', 'theme', 'animations', 'enhancements', 'opensource'].map((n) => `assets/css/${n}.css`),
  ...['main', 'animations', 'utils', 'blog'].map((n) => `assets/js/${n}.js`),
];

function htmlFiles(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...htmlFiles(p));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}

const pages = htmlFiles(root);

test('there are pages to check', () => {
  assert.ok(pages.length >= 6, `found ${pages.length}`);
});

test('legacy files are gone', () => {
  for (const f of LEGACY) assert.equal(existsSync(path.join(root, f)), false, `${f} still exists`);
});

test('no page references legacy files, bootstrap or a CDN', () => {
  for (const p of pages) {
    const html = readFileSync(p, 'utf8');
    const rel = path.relative(root, p);
    for (const f of LEGACY) {
      assert.ok(!html.includes(f), `${rel} references ${f}`);
    }
    assert.ok(!/bootstrap/i.test(html), `${rel} mentions bootstrap`);
    assert.ok(!/cdn\./i.test(html), `${rel} references a cdn`);
  }
});

test('no page has an inline style block', () => {
  for (const p of pages) {
    assert.ok(!/<style[\s>]/i.test(readFileSync(p, 'utf8')), `${path.relative(root, p)} has <style>`);
  }
});
