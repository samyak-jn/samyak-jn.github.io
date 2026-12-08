import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { startServer } from '../serve.mjs';

const FIXTURE = '/tests/fixtures/shell.html';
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
  const response = await page.goto(server.url + FIXTURE);
  assert.equal(response.status(), 200, 'fixture should be served');
  return { context, page };
}

const bodyBg = (page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test('390px: no horizontal scroll and 44x44 tap targets in nav and footer', async () => {
  const { context, page } = await open({ viewport: { width: 390, height: 844 } });
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(scrollWidth <= innerWidth, `scrollWidth ${scrollWidth} > innerWidth ${innerWidth}`);

  const targets = page.locator('.site-nav a, .site-nav button, .site-footer a');
  const count = await targets.count();
  assert.ok(count >= 8, `expected nav and footer targets, got ${count}`);
  for (let i = 0; i < count; i++) {
    const el = targets.nth(i);
    const box = await el.boundingBox();
    const label = (await el.getAttribute('aria-label')) || (await el.textContent()).trim();
    assert.ok(box, `${label} should be visible`);
    assert.ok(box.width >= 44 && box.height >= 44, `${label} is ${box.width}x${box.height}`);
  }
  await context.close();
});

test('body background follows the OS colour scheme', async () => {
  for (const [colorScheme, expected] of [['dark', 'rgb(21, 23, 26)'], ['light', 'rgb(246, 243, 238)']]) {
    const { context, page } = await open({ colorScheme });
    assert.equal(await bodyBg(page), expected, colorScheme);
    await context.close();
  }
});

test('a stored theme beats the OS setting', async () => {
  const { context, page } = await open({ colorScheme: 'dark' });
  await page.evaluate(() => localStorage.setItem('theme', 'light'));
  await page.reload();
  assert.equal(await bodyBg(page), 'rgb(246, 243, 238)');
  assert.equal(await page.getAttribute('.theme-toggle', 'aria-label'), 'Switch to dark theme');
  await context.close();
});

test('an unknown stored theme is ignored (OS dark wins)', async () => {
  const { context, page } = await open({ colorScheme: 'dark' });
  await page.evaluate(() => localStorage.setItem('theme', 'blue'));
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), undefined);
  assert.equal(await bodyBg(page), 'rgb(21, 23, 26)');
  assert.equal(await page.getAttribute('.theme-toggle', 'aria-label'), 'Switch to light theme');
  await page.click('.theme-toggle');
  assert.equal(await page.evaluate(() => localStorage.getItem('theme')), 'light');
  await context.close();
});

test('toggle label matches the OS theme when nothing is stored', async () => {
  const { context, page } = await open({ colorScheme: 'dark' });
  assert.equal(await page.getAttribute('.theme-toggle', 'aria-label'), 'Switch to light theme');
  assert.equal(await page.getAttribute('.theme-toggle', 'aria-pressed'), null);
  assert.equal(await page.getAttribute('.theme-toggle', 'hidden'), null);
  await context.close();
});

test('toggle flips the theme and the choice survives a reload', async () => {
  const { context, page } = await open({ colorScheme: 'light' });
  await page.click('.theme-toggle');
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  assert.equal(await page.getAttribute('.theme-toggle', 'aria-label'), 'Switch to light theme');
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  assert.equal(await page.evaluate(() => localStorage.getItem('theme')), 'dark');
  assert.equal(await bodyBg(page), 'rgb(21, 23, 26)');
  await page.click('.theme-toggle');
  await page.reload();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  await context.close();
});

test('nav marks the current page but never a hash link', async () => {
  const { context, page } = await open();
  // The fixture is not a real page, so no nav link matches its path.
  assert.equal(await page.locator('.site-nav [aria-current]').count(), 0);
  // site.js has no exports; pretend we are on about.html and run it again
  // (a query string makes the browser load a fresh module instance).
  await page.evaluate(() => history.replaceState(null, '', '/about.html'));
  await page.evaluate(() => import('/assets/js/site.js?again'));
  const current = await page.locator('.site-nav [aria-current="page"]').evaluateAll((els) =>
    els.map((el) => el.getAttribute('href')),
  );
  assert.deepEqual(current, ['about.html']);
  await context.close();
});

test('home ("/") marks nothing, since its only nav link has a hash', async () => {
  const { context, page } = await open();
  await page.evaluate(() => history.replaceState(null, '', '/'));
  await page.evaluate(() => import('/assets/js/site.js?root'));
  assert.equal(await page.locator('.site-nav [aria-current]').count(), 0);
  await context.close();
});

test('an extensionless URL ("/blog") marks blog.html', async () => {
  const { context, page } = await open();
  await page.evaluate(() => history.replaceState(null, '', '/blog'));
  await page.evaluate(() => import('/assets/js/site.js?pretty'));
  const current = await page.locator('.site-nav [aria-current="page"]').evaluateAll((els) =>
    els.map((el) => el.getAttribute('href')),
  );
  assert.deepEqual(current, ['blog.html']);
  await context.close();
});

test('transitions are short, and gone under reduced motion', async () => {
  const duration = (page) =>
    page.evaluate(() => getComputedStyle(document.querySelector('.btn')).transitionDuration);
  let { context, page } = await open({ reducedMotion: 'no-preference' });
  const normal = await duration(page);
  const seconds = normal.split(',').map((s) => parseFloat(s));
  assert.ok(seconds.some((s) => s > 0), `expected a transition, got ${normal}`);
  assert.ok(seconds.every((s) => s <= 0.2), `transition too long: ${normal}`);
  await context.close();

  ({ context, page } = await open({ reducedMotion: 'reduce' }));
  assert.equal(await duration(page), '0s');
  await context.close();
});

for (const colorScheme of ['light', 'dark']) {
  test(`axe: no serious or critical violations (${colorScheme})`, async () => {
    const { context, page } = await open({ colorScheme });
    await page.evaluate(() => document.fonts.ready);
    const results = await new AxeBuilder({ page }).analyze();
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    assert.deepEqual(
      bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      [],
    );
    await context.close();
  });
}

test('footer: dark block in light theme, plain variant on paper', async () => {
  const { context, page } = await open({ colorScheme: 'light' });
  const style = () =>
    page.evaluate(() => {
      const f = document.querySelector('.site-footer');
      const bar = getComputedStyle(document.querySelector('.site-footer__bar'));
      return { bg: getComputedStyle(f).backgroundColor, color: getComputedStyle(f).color, rule: bar.borderTopColor };
    });
  assert.deepEqual(await style(), { bg: 'rgb(30, 35, 39)', color: 'rgb(236, 232, 225)', rule: 'rgb(52, 58, 64)' });
  await page.evaluate(() => document.querySelector('.site-footer').classList.add('site-footer--plain'));
  assert.deepEqual(await style(), { bg: 'rgb(246, 243, 238)', color: 'rgb(30, 35, 39)', rule: 'rgb(217, 211, 201)' });
  const results = await new AxeBuilder({ page }).include('.site-footer').analyze();
  assert.deepEqual(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id), []);
  await context.close();
});

test('.wrap--read works on its own: centred, padded, capped', async () => {
  const { context, page } = await open({ viewport: { width: 1440, height: 900 } });
  const read = async () =>
    page.evaluate(() => {
      const el = document.createElement('main');
      el.className = 'wrap--read';
      el.textContent = 'x';
      document.body.append(el);
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const out = { pad: cs.paddingLeft, left: r.left, right: innerWidth - r.right, width: r.width };
      el.remove();
      return out;
    });
  const wide = await read();
  assert.equal(wide.pad, '32px');
  assert.ok(Math.abs(wide.left - wide.right) < 1, `not centred: ${JSON.stringify(wide)}`);
  assert.ok(wide.width < 900, `not capped: ${wide.width}`);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal((await read()).pad, '20px');
  await context.close();
});

test('without JS the nav links are visible', async () => {
  const { context, page } = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const links = page.locator('.site-nav nav a');
  assert.equal(await links.count(), 5);
  for (let i = 0; i < 5; i++) assert.ok(await links.nth(i).isVisible());
  await context.close();
});

test('fonts are self-hosted and load', async () => {
  const { context, page } = await open();
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load('400 1rem "IBM Plex Sans"'),
      document.fonts.load('600 1rem "IBM Plex Sans"'),
      document.fonts.load('400 1rem "IBM Plex Mono"'),
      document.fonts.load('500 1rem "IBM Plex Mono"'),
    ]);
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight}`);
  });
  assert.equal(loaded.length, 4, loaded.join(', '));
  await context.close();
});

test('toggle is hidden in the markup and stays hidden without JS', async () => {
  const { context, page } = await open({ colorScheme: 'light', javaScriptEnabled: false });
  assert.equal(await page.locator('.theme-toggle').isVisible(), false);
  assert.notEqual(await page.getAttribute('.theme-toggle', 'hidden'), null);
  await context.close();
});
