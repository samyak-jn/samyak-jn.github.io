import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { startServer } from '../serve.mjs';

const SLUG = 'koji-bodhi-pungi-field-guide';
let server;
let browser;

before(async () => {
  server = await startServer();
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function open(query, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const response = await page.goto(`${server.url}/post.html${query}`);
  assert.equal(response.status(), 200, 'post.html should be served');
  return { context, page };
}

test('series post: title, part line, previous link, head metadata', async () => {
  const { context, page } = await open(`?slug=${SLUG}`);
  await page.waitForSelector('main h1');
  assert.equal(await page.textContent('main h1'), 'Koji, Bodhi and Pungi: a field guide');
  assert.match(await page.textContent('main'), /Part 3 of 3 in How Fedora ships/);
  const prev = page.locator('nav[aria-label="Series"] a', { hasText: 'Previous' });
  assert.equal(await prev.getAttribute('href'), 'post.html?slug=what-is-a-fedora-compose');
  assert.equal(await page.locator('nav[aria-label="Series"] a', { hasText: 'Next' }).count(), 0);
  assert.equal(await page.title(), 'Koji, Bodhi and Pungi: a field guide | Samyak Jain');
  assert.match(await page.getAttribute('meta[name="description"]', 'content'), /Three tools, three questions/);
  assert.equal(await page.locator('main a.post__back[href="blog.html"]').count(), 1);
  assert.equal(await page.locator('meta[name="robots"]').count(), 0);
  await context.close();
});

test('old id links resolve (post.html?slug=15)', async () => {
  const { context, page } = await open('?slug=15');
  await page.waitForSelector('main h1');
  assert.equal(await page.textContent('main h1'), 'How a Fedora release is made: from Rawhide to a Tuesday');
  await context.close();
});

test('cover is uncropped at its natural ratio, and shown once', async () => {
  const { context, page } = await open(`?slug=${SLUG}`, { viewport: { width: 390, height: 844 } });
  const cover = page.locator('main img.post__cover');
  await cover.waitFor();
  await page.waitForFunction(() => document.querySelector('main img.post__cover').complete);
  const info = await cover.evaluate((img) => ({
    fit: getComputedStyle(img).objectFit,
    w: img.getBoundingClientRect().width,
    h: img.getBoundingClientRect().height,
    nw: img.naturalWidth,
    nh: img.naturalHeight,
  }));
  assert.notEqual(info.fit, 'cover');
  assert.ok(Math.abs(info.h / info.w - info.nh / info.nw) <= 0.02, JSON.stringify(info));
  assert.equal(await page.locator('main img[src$="package-journey.png"]').count(), 1);
  await context.close();
});

test('every post fits at 390 and its code blocks scroll on their own', async () => {
  const { context, page } = await open('', { viewport: { width: 390, height: 844 } });
  const ids = await page.evaluate(async () => (await fetch('data/posts/index.json')).json());
  assert.ok(ids.length >= 13);
  for (const id of ids) {
    await page.goto(`${server.url}/post.html?slug=${id}`);
    await page.waitForSelector('main h1');
    assert.notEqual(await page.textContent('main h1'), 'Post not found', `post ${id}`);
    await page.waitForLoadState('load');
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    assert.ok(scrollWidth <= innerWidth, `post ${id}: scrollWidth ${scrollWidth} > ${innerWidth}`);
    const overflows = await page.$$eval('main pre', (els) => els.map((e) => getComputedStyle(e).overflowX));
    for (const o of overflows) assert.equal(o, 'auto', `post ${id}: pre overflow-x`);
    const bad = await page.$$eval('main img', (els) =>
      els.filter((e) => !e.hasAttribute('alt') || !e.getAttribute('width') || !e.getAttribute('height')).length);
    assert.equal(bad, 0, `post ${id}: images need alt, width and height`);
  }
  await context.close();
});

test('unknown or missing slug shows not-found with a way back', async () => {
  for (const query of ['?slug=nope', '', '?slug=']) {
    const { context, page } = await open(query);
    await page.waitForSelector('main h1');
    assert.equal(await page.textContent('main h1'), 'Post not found', query);
    assert.ok((await page.locator('main a[href="blog.html"]').count()) > 0, query);
    assert.equal(await page.getByText('Loading post…').count(), 0, query);
    assert.equal(await page.locator('meta[name="robots"][content="noindex"]').count(), 1, query);
    await context.close();
  }
});

test('axe is clean in both themes', async () => {
  for (const colorScheme of ['light', 'dark']) {
    const { context, page } = await open(`?slug=${SLUG}`, { colorScheme });
    await page.waitForSelector('main h1');
    await page.waitForLoadState('load');
    const { violations } = await new AxeBuilder({ page }).analyze();
    assert.deepEqual(violations.map((v) => `${v.id}: ${v.nodes[0].html}`), [], colorScheme);
    await context.close();
  }
});

test('without JS the page shows the noscript message and no loading text', async () => {
  const { context, page } = await open(`?slug=${SLUG}`, { javaScriptEnabled: false });
  const text = await page.textContent('main');
  assert.match(text, /This page needs JavaScript to show the post/);
  assert.doesNotMatch(text, /Loading/);
  await context.close();
});

test('?id=15 opens post 15', async () => {
  const { context, page } = await open('?id=15');
  await page.waitForSelector('main h1');
  assert.equal(await page.textContent('main h1'), 'How a Fedora release is made: from Rawhide to a Tuesday');
  await context.close();
});

test('post date shows month, day and year', async () => {
  const { context, page } = await open('?slug=how-a-fedora-release-is-made');
  await page.waitForSelector('main h1');
  assert.match(await page.textContent('.post__meta'), /^Dec 9, 2026, \d+ min read/);
  await context.close();
});
