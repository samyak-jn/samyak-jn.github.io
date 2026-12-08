import test from 'node:test';
import assert from 'node:assert/strict';
import {
  readingMinutes, talkLabel, byDateDesc, groupByYear, seriesNav, loadJSONList,
} from '../../assets/js/lib/content.js';

const words = (n) => Array(n).fill('w').join(' ');

test('readingMinutes', () => {
  assert.equal(readingMinutes(words(440)), 2);
  assert.equal(readingMinutes('hi'), 1);
  assert.equal(readingMinutes('```\n' + words(1000) + '\n```\n' + words(10)), 1);
});

test('talkLabel', () => {
  assert.deepEqual(
    talkLabel({ title: 'Flock 2025', type: 'Talk on mentoring', location: 'Prague, Czechia', date: '2025-06' }),
    { event: 'Flock 2025', detail: 'Talk on mentoring', meta: '2025, Prague, Czechia' });
  assert.deepEqual(
    talkLabel({ title: 'Flock', talk: 'X', type: 'T', location: null, date: '2026' }),
    { event: 'Flock', detail: 'X', meta: '2026' });
  assert.deepEqual(
    talkLabel({ title: 'FOSDEM 2024', talk: 'X', type: 'Talk', location: 'Brussels', date: '2024-02' }),
    { event: 'FOSDEM 2024', detail: 'X', meta: '2024, Brussels' });
  assert.deepEqual(
    talkLabel({ title: 'IndiaFOSS 2026', location: null, date: '2026' }),
    { event: 'IndiaFOSS 2026', detail: null, meta: '2026' });
});

test('byDateDesc', () => {
  const a = { id: '8', date: '2026' }, b = { id: '9', date: '2026' };
  assert.deepEqual([a, b].sort(byDateDesc).map((p) => p.id), ['9', '8']);
  const c = { id: '8', date: '2026-03-01' }, d = { id: '9', date: '2026' };
  assert.deepEqual([c, d].sort(byDateDesc).map((p) => p.id), ['9', '8']);
  const e = { id: '1', date: '2026-12-09' }, f = { id: '2', date: '2026-12-01' }, g = { id: '3', date: '2027' };
  assert.deepEqual([f, e, g].sort(byDateDesc).map((p) => p.id), ['3', '1', '2']);
});

test('groupByYear', () => {
  const p = [
    { id: '1', date: '2024-01-02' }, { id: '2', date: '2026-12-01' }, { id: '3', date: '2026-12-09' },
  ];
  assert.deepEqual(groupByYear(p), [
    { year: 2026, posts: [p[2], p[1]] },
    { year: 2024, posts: [p[0]] },
  ]);
});

test('seriesNav', () => {
  const mk = (n) => ({ id: String(n), slug: 's' + n, title: 'T' + n, date: '2026-12-0' + n, series: 'Releng', part: n });
  const posts = [mk(3), mk(1), mk(2), { id: '9', slug: 'o', title: 'O', date: '2026-01-01' }];
  const nav = seriesNav(posts, posts[2]);
  assert.equal(nav.series, 'Releng');
  assert.equal(nav.part, 2);
  assert.equal(nav.total, 3);
  assert.equal(nav.prev.part, 1);
  assert.equal(nav.next.part, 3);
  assert.equal(seriesNav(posts, posts[3]), null);
  assert.equal(seriesNav(posts, posts[1]).prev, null);
});

test('loadJSONList drops failures and hidden entries', async () => {
  const orig = globalThis.fetch;
  const ok = (body) => ({ ok: true, json: async () => body });
  globalThis.fetch = async (url) => {
    if (url === 'd/index.json') return ok(['1', '2', '3']);
    if (url === 'd/1.json') return ok({ id: '1', date: '2025' });
    if (url === 'd/2.json') return { ok: false, status: 404, json: async () => ({}) };
    if (url === 'd/3.json') return ok({ id: '3', date: '2026', hidden: true });
    throw new Error('unexpected ' + url);
  };
  try {
    const r = await loadJSONList('d');
    assert.equal(r.length, 1);
    assert.equal(r[0].id, '1');
  } finally {
    globalThis.fetch = orig;
  }
});
