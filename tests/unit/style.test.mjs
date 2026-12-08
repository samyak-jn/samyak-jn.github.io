import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SKIP = new Set(['docs', 'node_modules', 'tests']);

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

// Visible text joins nothing with a middle dot and appends no arrows; the
// <title> may use " | ". Checks every served page and script.
const GLYPHS = /·|&middot;|&#183;|→|←|&rarr;|&larr;/;

test('no middle-dot joins or link arrows in served HTML or JS', () => {
  const html = files(root, '.html').map((f) => [f, readFileSync(f, 'utf8').replace(/<title>[\s\S]*?<\/title>/i, '')]);
  const js = files(path.join(root, 'assets'), '.js').map((f) => [f, readFileSync(f, 'utf8')]);
  assert.ok(html.length >= 6 && js.length >= 5, `found ${html.length} html, ${js.length} js`);
  for (const [f, text] of [...html, ...js]) {
    const m = text.match(GLYPHS);
    assert.equal(m, null, `${rel(f)} contains ${m?.[0]}`);
  }
});

// The release gate page is monochrome: its stylesheet sets no colour of its
// own and uses only the shared tokens.
test('release-gate.css uses token colours only', () => {
  const text = readFileSync(path.join(root, 'assets/css/pages/release-gate.css'), 'utf8');
  const m = text.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  assert.equal(m, null, `release-gate.css sets a colour: ${m?.[0]}`);
});
