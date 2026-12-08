import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { startServer } from '../serve.mjs';

let server;
let browser;
let posts;

before(async () => {
  server = await startServer();
  browser = await chromium.launch();
  const ids = JSON.parse(await readFile(new URL('../../data/posts/index.json', import.meta.url), 'utf8'));
  posts = await Promise.all(ids.map(async (id) =>
    JSON.parse(await readFile(new URL(`../../data/posts/${id}.json`, import.meta.url), 'utf8'))));
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const response = await page.goto(server.url + '/blog.html');
  assert.equal(response.status(), 200);
  await page.waitForSelector('#post-list .list-row');
  return { context, page };
}

const rows = (page) => page.locator('#post-list .list-row');
const visibleRows = (page) => page.locator('#post-list .list-row:visible');

for (const width of [390, 1440]) {
  test(`blog ${width}px: no horizontal scroll and axe clean`, async () => {
    const { context, page } = await open({ viewport: { width, height: 900 } });
    const m = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
    assert.ok(m.s <= m.w, `scrollWidth ${m.s} > ${m.w}`);
    const results = await new AxeBuilder({ page }).analyze();
    assert.deepEqual(results.violations.map((v) => v.id), []);
    await context.close();
  });
}

test('blog 390px: filter buttons wrap and are at least 44px tall', async () => {
  const { context, page } = await open({ viewport: { width: 390, height: 900 } });
  const buttons = page.locator('.filters button');
  const n = await buttons.count();
  assert.ok(n > 3);
  const tops = new Set();
  for (let i = 0; i < n; i++) {
    const box = await buttons.nth(i).boundingBox();
    assert.ok(box.height >= 44, `button ${i} height ${box.height}`);
    assert.ok(box.x >= 0 && box.x + box.width <= 390, `button ${i} outside viewport`);
    tops.add(Math.round(box.y));
  }
  assert.ok(tops.size > 1, 'filters should wrap onto several lines');
  await context.close();
});

test('blog rows: count, first year, heading', async () => {
  const { context, page } = await open();
  assert.equal(await rows(page).count(), posts.length);
  assert.equal((await page.locator('h1').innerText()).trim(), 'Writing');
  assert.equal((await page.locator('#post-list h2').first().innerText()).trim(), '2026');
  await page.waitForFunction(() => document.querySelector('#post-list .list-row .post__time'));
  assert.match(await rows(page).first().innerText(), /min read/);
  await context.close();
});

test('blog search matches title or excerpt, case-insensitive', async () => {
  const { context, page } = await open();
  await page.fill('input[type=search]', 'Compose');
  const matches = (p) => `${p.title} ${p.excerpt} ${p.tags.join(' ')}`.toLowerCase().includes('compose');
  const expected = posts.filter(matches).length;
  assert.ok(expected > 0);
  assert.equal(await visibleRows(page).count(), expected);
  const texts = (await visibleRows(page).allInnerTexts()).join('\n');
  for (const p of posts.filter((x) => !matches(x))) assert.ok(!texts.includes(p.title), p.title);
  await context.close();
});

function tagCounts() {
  const m = new Map();
  for (const t of posts.flatMap((p) => p.tags)) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

test('blog filter buttons: All plus tags used by 2+ posts', async () => {
  const { context, page } = await open();
  const expected = 1 + [...tagCounts().values()].filter((n) => n >= 2).length;
  assert.equal(await page.locator('.filters button').count(), expected);
  assert.equal((await page.locator('.filters button').first().innerText()).trim(), 'All');
  await context.close();
});

test('blog search finds a post by a single-use tag', async () => {
  const { context, page } = await open();
  const counts = tagCounts();
  const post = posts.find((p) => p.tags.some((t) => counts.get(t) === 1));
  const tag = post.tags.find((t) => counts.get(t) === 1);
  await page.fill('input[type=search]', tag);
  const texts = await visibleRows(page).allInnerTexts();
  assert.ok(texts.some((t) => t.includes(post.title)), `${tag} should show ${post.title}`);
  await context.close();
});

test('blog tag filter: fedora', async () => {
  const { context, page } = await open();
  const btn = page.locator('.filters button', { hasText: /^fedora$/ });
  await btn.click();
  assert.equal(await btn.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('.filters button[aria-pressed=true]').count(), 1);
  const expected = posts.filter((p) => p.tags.includes('fedora')).length;
  assert.equal(await visibleRows(page).count(), expected);
  await context.close();
});

test('e2e: blog zero results and clear', async () => {
  const { context, page } = await open();
  await page.fill('input[type=search]', 'zzzz');
  assert.equal(await visibleRows(page).count(), 0);
  assert.equal(await page.locator('#post-list h2:visible').count(), 0);
  assert.equal(await page.locator('.series:visible').count(), 0);
  await page.getByText('No posts match.').waitFor({ state: 'visible' });
  assert.equal(await page.locator('[role=status]').innerText(), 'No posts match.');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  assert.equal(await page.locator('[role=status]').innerText(), `${posts.filter((p) => !p.hidden).length} posts`);
  assert.equal(await visibleRows(page).count(), posts.length);
  assert.equal(await page.locator('input[type=search]').inputValue(), '');
  assert.equal(await page.locator('.filters button[aria-pressed=true]').innerText(), 'All');
  assert.ok(await page.locator('.series:visible').count() > 0);
  await context.close();
});

test('blog without JS: noscript links to the series', async () => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(server.url + '/blog.html');
  const links = await page.locator('noscript a[href^="post.html?slug="]').count();
  assert.equal(links, 3);
  assert.equal(await page.locator('input[type=search]').isVisible(), false);
  assert.equal(await page.locator('label[for=q]').isVisible(), false);
  assert.equal(await page.locator('#filters').isVisible(), false);
  await context.close();
});

test('blog load failure: fallback text and series links', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route('**/data/posts/index.json', (route) => route.fulfill({ status: 500, body: 'no' }));
  await page.goto(server.url + '/blog.html');
  await page.getByText("Couldn't load the post list.").waitFor({ state: 'visible' });
  assert.equal(await page.getAttribute('#load-error', 'role'), 'alert');
  assert.equal(await page.locator('#load-error a[href^="post.html?slug="]:visible').count(), 3);
  assert.equal(await page.locator('input[type=search]').isVisible(), false);
  await context.close();
});
