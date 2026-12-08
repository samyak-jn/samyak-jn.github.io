import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync, openSync, readSync, closeSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const p = (...a) => path.join(root, ...a);
const readJson = (f) => JSON.parse(readFileSync(p(f), 'utf8'));

const ids = readJson('data/conferences/index.json');
const confs = () => ids.map((id) => readJson(`data/conferences/${id}.json`));

test('conference index lists 1 to 9 and each parses with a valid date', () => {
  assert.deepEqual(ids.map(String), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
  for (const c of confs()) {
    assert.match(c.date, /^\d{4}(-\d{2}(-\d{2})?)?$/, `date of ${c.id}`);
  }
});

test('conference images are real files, never profile.jpg', () => {
  for (const c of confs()) {
    assert.notEqual(c.image, 'assets/images/profile.jpg');
    if (c.image !== null) {
      assert.ok(c.image.startsWith('assets/images/web/'), `${c.id} image under web/`);
      assert.ok(existsSync(p(c.image)), `${c.image} exists`);
    }
  }
});

test('no bracketed placeholders in conference strings', () => {
  for (const c of confs()) {
    for (const [k, v] of Object.entries(c)) {
      if (typeof v === 'string') assert.doesNotMatch(v, /\[[^\]]+\]/, `${c.id}.${k}`);
    }
  }
});

test('conference specifics', () => {
  const by = Object.fromEntries(confs().map((c) => [String(c.id), c]));
  assert.equal(by['3'].hidden, true);
  assert.equal(by['5'].hidden, true);
  assert.equal(by['1'].talk, 'Fedora Release Engineering: Scaling Linux Distribution Releases');
  assert.equal(by['6'].image, 'assets/images/web/minidebconf-goa.jpg');
  assert.equal(by['7'].title, 'Flock 2025');
  assert.equal(by['8'].image, 'assets/images/web/devconf-doodle.jpg');
  assert.equal(by['9'].title, 'IndiaFOSS 2026');
  assert.ok(!('type' in by['9']));
  for (const k of ['7', '8', '9']) assert.ok(!('talk' in by[k]));
});

test('releng posts carry series and part', () => {
  [15, 16, 17].forEach((n, i) => {
    const post = readJson(`data/posts/${n}.json`);
    assert.equal(post.series, 'How Fedora ships');
    assert.equal(post.part, i + 1);
  });
});

test('data/projects is gone', () => {
  assert.equal(existsSync(p('data/projects')), false);
});

test('resume exists and has no phone number', (t) => {
  const f = p('assets/resume/Samyak_Jain_Resume.pdf');
  assert.ok(existsSync(f));
  const r = spawnSync('pdftotext', [f, '-']);
  if (r.error) return t.skip('pdftotext not installed');
  assert.doesNotMatch(r.stdout.toString(), /\+91|\b\d{10}\b/);
});

test('web images are small and have no EXIF', () => {
  const dir = p('assets/images/web');
  assert.ok(existsSync(dir), 'assets/images/web exists');
  const files = readdirSync(dir);
  assert.ok(files.length >= 6);
  for (const f of files) {
    const full = path.join(dir, f);
    assert.ok(statSync(full).size < 300 * 1024, `${f} under 300 KB`);
    if (/\.jpe?g$/i.test(f)) {
      const fd = openSync(full, 'r');
      const buf = Buffer.alloc(65536);
      const n = readSync(fd, buf, 0, 65536, 0);
      closeSync(fd);
      assert.equal(buf.subarray(0, n).includes(Buffer.from('Exif\0\0', 'latin1')), false, `${f} has Exif`);
    }
  }
});
