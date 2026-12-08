import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { startServer } from '../serve.mjs';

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

async function open(path, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const response = await page.goto(server.url + '/' + path);
  assert.equal(response.status(), 200, `${path} should be served`);
  await page.waitForLoadState('networkidle');
  return { context, page };
}

const PAGES = ['about.html', 'contact.html'];

for (const p of PAGES) {
  for (const width of [390, 1440]) {
    test(`${p}: no horizontal scroll at ${width}`, async () => {
      const { context, page } = await open(p, { viewport: { width, height: 900 } });
      const m = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: window.innerWidth }));
      assert.ok(m.s <= m.w, `scrollWidth ${m.s} > innerWidth ${m.w}`);
      await context.close();
    });
  }
  for (const scheme of ['light', 'dark']) {
    test(`${p}: axe clean in ${scheme}`, async () => {
      const { context, page } = await open(p, { colorScheme: scheme, viewport: { width: 390, height: 900 } });
      const results = await new AxeBuilder({ page }).analyze();
      assert.deepEqual(results.violations.map((v) => `${v.id}: ${v.nodes[0].html}`), []);
      await context.close();
    });
  }
  test(`${p}: text has no phone number`, async () => {
    const { context, page } = await open(p);
    const text = await page.locator('body').innerText();
    assert.ok(!/\+91|\b\d{10}\b/.test(text), 'phone-like number found');
    await context.close();
  });
}

test('about.html#conferences scrolls into view and lists 7 rows', async () => {
  const { context, page } = await open('about.html#conferences', { viewport: { width: 390, height: 844 } });
  await page.waitForFunction(() => document.querySelectorAll('#conferences .list-row').length > 1);
  const rows = await page.locator('#conferences .list-row').count();
  assert.equal(rows, 7);
  const top = await page.evaluate(() => document.getElementById('conferences').getBoundingClientRect().top);
  assert.ok(top < 844, `section top ${top} not in viewport`);
  await context.close();
});

test('about facts: dates present, no release count', async () => {
  const { context, page } = await open('about.html');
  const text = await page.locator('main').innerText();
  assert.ok(text.includes('Jul 2021'));
  assert.ok(text.includes('Oct 2020'));
  assert.ok(!/Fedora (releases )?\d\d\s*[-–]\s*\d\d/.test(text));
  await context.close();
});

test('contact has email and résumé links and no form', async () => {
  const { context, page } = await open('contact.html');
  assert.ok((await page.locator('a[href="mailto:samyak.jn11@gmail.com"]').count()) >= 1);
  assert.ok((await page.locator('a[href="assets/resume/Samyak_Jain_Resume.pdf"]').count()) >= 1);
  assert.equal(await page.locator('form').count(), 0);
  assert.equal(await page.locator('.site-footer--plain').count(), 1);
  await context.close();
});

test('about.html without JS lists the 7 talks with no link back to home', async () => {
  const { context, page } = await open('about.html', { javaScriptEnabled: false });
  assert.equal(await page.locator('#conferences .list-row').count(), 7);
  assert.equal(await page.locator('#conferences a[href="index.html#talks"]').count(), 0);
  assert.ok(!(await page.locator('#conferences').innerText()).includes('home page'));
  await context.close();
});
