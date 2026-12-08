import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKIP = new Set(['release-gate', 'docs', 'node_modules', 'tests']);

function files(dir, ext) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p, ext));
    else if (e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

const rel = (p) => path.relative(root, p);

// The old clay accent and cream paper, light and dark.
const OLD_ACCENTS = ['#b4532a', '#9c4522', '#e08a5f', '#f6f3ee'];

test('no CSS file uses the old accent colours', () => {
  const css = files(path.join(root, 'assets'), '.css');
  assert.ok(css.length >= 5, `found ${css.length} css files`);
  for (const f of css) {
    const text = readFileSync(f, 'utf8').toLowerCase();
    for (const hex of OLD_ACCENTS) assert.ok(!text.includes(hex), `${rel(f)} uses ${hex}`);
  }
});
