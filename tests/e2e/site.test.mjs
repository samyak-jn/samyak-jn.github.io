import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startServer } from '../serve.mjs';

const PAGES = [
  '/index.html',
  '/about.html',
  '/blog.html',
  '/post.html?slug=koji-bodhi-pungi-field-guide',
  '/contact.html',
  '/release-gate/index.html',
];
const NAV_LABELS = ['about', 'work', 'writing', 'talks', 'contact'];
const PHONE = /\+91|\b\d{10}\b/;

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

async function open(url, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  const response = await page.goto(server.url + url, { waitUntil: 'networkidle' });
  assert.equal(response.status(), 200, `${url} should be served`);
  await page.evaluate(() => document.fonts.ready);
  return { context, page, errors };
}

for (const url of PAGES) {
  for (const width of [390, 1440]) {
    test(`site ${url} at ${width}: overflow, console, text, hover, phone`, async () => {
      const { context, page, errors } = await open(url, { viewport: { width, height: 900 } });

      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      assert.ok(scrollWidth <= innerWidth, `scrollWidth ${scrollWidth} > innerWidth ${innerWidth}`);

      assert.deepEqual(errors, [], 'console errors');

      const text = await page.evaluate(() => document.body.innerText);
      assert.ok(!/\[[^\]\n]*\]/.test(text), `bracketed text: ${text.match(/\[[^\]\n]*\]/)}`);
      assert.ok(!PHONE.test(text), 'phone-like number in page text');

      // Nothing in main may be hidden (opacity 0 or visibility hidden) once loaded,
      // which would mean it only appears on :hover or after a script runs.
      const hidden = await page.evaluate(() => {
        const out = [];
        const skip = (el) =>
          el.closest('[hidden], noscript, .skip');
        for (const el of document.querySelectorAll('main *')) {
          if (skip(el)) continue;
          const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
          if (!hasText && el.tagName !== 'IMG') continue;
          const cs = getComputedStyle(el);
          if (cs.opacity === '0' || cs.visibility === 'hidden') {
            out.push(`${el.tagName.toLowerCase()}.${el.className}: ${el.textContent.trim().slice(0, 30)}`);
          }
        }
        return out;
      });
      assert.deepEqual(hidden, [], 'hidden elements in main');
      await context.close();
    });

    test(`site ${url} at ${width}: keyboard reaches skip link then every nav link`, async () => {
      const { context, page } = await open(url, { viewport: { width, height: 900 } });
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Skip to content');
      const seen = new Set();
      for (let i = 0; i < 30 && seen.size < NAV_LABELS.length; i++) {
        await page.keyboard.press('Tab');
        const label = await page.evaluate(() => {
          const el = document.activeElement;
          return el && el.closest('nav[aria-label="Main"]') ? el.textContent.trim().toLowerCase() : null;
        });
        if (label) seen.add(label);
      }
      assert.deepEqual([...seen].sort(), [...NAV_LABELS].sort());
      await context.close();
    });
  }
}

test('site: every same-origin link on every page resolves to 200', async () => {
  const targets = new Set();
  for (const url of PAGES) {
    const { context, page } = await open(url);
    const hrefs = await page.evaluate(() =>
      [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
    await context.close();
    for (const href of hrefs) {
      if (/^(mailto:|tel:|javascript:)/.test(href)) continue;
      const abs = new URL(href, server.url + url);
      if (abs.origin !== server.url) continue;
      targets.add(abs.pathname);
    }
  }
  assert.ok(targets.size >= 5, `expected a realistic number of links, got ${targets.size}`);
  const bad = [];
  for (const pathname of targets) {
    const res = await fetch(server.url + pathname);
    if (res.status !== 200) bad.push(`${pathname} -> ${res.status}`);
  }
  assert.deepEqual(bad, []);
});

test('site: every page has light and dark theme-color metas', async () => {
  for (const url of [...PAGES, '/portfolio.html']) {
    const html = await (await fetch(server.url + url)).text();
    assert.match(html, /<meta name="theme-color" content="#ffffff" media="\(prefers-color-scheme: light\)">/, url);
    assert.match(html, /<meta name="theme-color" content="#101010" media="\(prefers-color-scheme: dark\)">/, url);
  }
});

test('site: portfolio.html is served and redirects to the home work section', async () => {
  const html = await (await fetch(server.url + '/portfolio.html')).text();
  assert.match(html, /url=index\.html#work/);
});

test('e2e: home readable without JS', async () => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(server.url + '/index.html');
  assert.equal((await page.locator('h1').innerText()).trim(), "Hi, I'm Samyak.");
  for (const sel of ['.now', '#work', '#path', '#writing', '#talks', 'footer a[href^="mailto:"]']) {
    assert.ok(await page.locator(sel).first().isVisible(), `${sel} should be visible without JS`);
  }
  assert.equal(await page.locator('#work article').count(), 3);
  assert.equal(await page.locator('#talk-list a[href="about.html#conferences"]').count(), 1);
  await context.close();
});

test('e2e: theme follows OS and persists', async () => {
  const pixel = async (page) => {
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 10, height: 10 } });
    const probe = await browser.newPage();
    const rgb = await probe.evaluate(async (b64) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 10;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return [...ctx.getImageData(5, 5, 1, 1).data].slice(0, 3);
    }, png.toString('base64'));
    await probe.close();
    return rgb;
  };
  const near = (got, want) => got.every((v, i) => Math.abs(v - want[i]) <= 2);

  const context = await browser.newContext({ colorScheme: 'dark', viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(server.url + '/index.html', { waitUntil: 'domcontentloaded' });
  let rgb = await pixel(page);
  assert.ok(near(rgb, [16, 16, 16]), `first frame under dark OS should be dark, got ${rgb}`);
  await page.waitForLoadState('load');
  assert.equal(await page.evaluate(() => localStorage.getItem('theme')), null);

  await page.evaluate(() => document.querySelector('.theme-toggle').click());
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  await page.reload({ waitUntil: 'domcontentloaded' });
  rgb = await pixel(page);
  assert.ok(near(rgb, [255, 255, 255]), `stored light beats dark OS, got ${rgb}`);
  assert.equal(await page.evaluate(() => localStorage.getItem('theme')), 'light');
  await context.close();
});
