import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { startServer } from '../serve.mjs';

const PAGE = '/index.html';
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

async function open(options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const response = await page.goto(server.url + PAGE);
  assert.equal(response.status(), 200, 'home should be served');
  return { context, page };
}

// Wait until home.js has swapped the static fallback for real talk rows.
const talksLoaded = (page) =>
  page.waitForFunction(() => document.querySelectorAll('#talk-list li.list-row').length > 0);

for (const width of [390, 1440]) {
  for (const colorScheme of ['light', 'dark']) {
    test(`${width}px ${colorScheme}: no horizontal scroll and no serious axe violations`, async () => {
      const { context, page } = await open({ viewport: { width, height: 900 }, colorScheme });
      await talksLoaded(page);
      await page.evaluate(() => document.fonts.ready);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      assert.ok(scrollWidth <= innerWidth, `scrollWidth ${scrollWidth} > innerWidth ${innerWidth}`);
      const results = await new AxeBuilder({ page }).analyze();
      const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      assert.deepEqual(
        bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
        [],
      );
      await context.close();
    });
  }
}

test('talks: the newest five, IndiaFOSS 2026 first', async () => {
  const { context, page } = await open();
  await talksLoaded(page);
  const items = page.locator('#talk-list li');
  assert.equal(await items.count(), 5);
  assert.match(await items.first().innerText(), /IndiaFOSS 2026/);
  await context.close();
});

test('no bracketed placeholder text', async () => {
  const { context, page } = await open();
  await talksLoaded(page);
  const text = await page.evaluate(() => document.body.innerText);
  assert.doesNotMatch(text, /\[[a-z][^\]]*\]/i);
  await context.close();
});

test('every image has alt, width and height', async () => {
  const { context, page } = await open();
  const imgs = await page.locator('img').evaluateAll((els) =>
    els.map((el) => ({
      src: el.getAttribute('src'),
      alt: el.getAttribute('alt'),
      width: el.getAttribute('width'),
      height: el.getAttribute('height'),
    })),
  );
  assert.ok(imgs.length > 0, 'expected images on the home page');
  for (const img of imgs) {
    assert.ok(img.alt && img.alt.trim(), `${img.src} needs alt text`);
    assert.ok(img.width && img.height, `${img.src} needs width and height`);
  }
  await context.close();
});

test('without JS: hero, three work items and the talks fallback', async () => {
  const { context, page } = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  assert.equal((await page.locator('h1').innerText()).trim(), "Hi, I'm Samyak.");
  assert.equal(await page.locator('#work article').count(), 3);
  assert.equal(await page.locator('#talk-list a[href="about.html#conferences"]').count(), 1);
  await context.close();
});

test('series reading times are computed, and the static markup has none', async () => {
  const raw = await (await fetch(server.url + PAGE)).text();
  assert.doesNotMatch(raw, /series__meta">Part \d, \d+ min/);
  const { context, page } = await open();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.series__meta')].every((n) => /^Part \d, \d+ min read$/.test(n.textContent.trim())));
  await context.close();
});
