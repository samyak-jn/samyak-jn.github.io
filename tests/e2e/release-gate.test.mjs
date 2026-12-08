import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { startServer } from '../serve.mjs';

const PAGE = '/release-gate/index.html';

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
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(server.url + PAGE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.querySelectorAll('#ledger .entry').length === 3);
  return { context, page, errors };
}

// Promote c1, select the blocked c2, alter v13 and pin v13: every state the demo has.
async function interact(page) {
  await page.click('#btn-propose');
  await page.click('button[data-act="select"][data-id="c1"]');
  await page.click('button[data-act="promote"]');
  await page.waitForFunction(() => document.querySelectorAll('#ledger .entry').length === 4);
  await page.click('button[data-act="select"][data-id="c2"]');
  await page.click('#btn-tamper');
  await page.waitForFunction(() => document.querySelector('#banner').classList.contains('bad'));
  await page.selectOption('#pin', 'v13');
  await page.locator('#ledger details').first().evaluate((d) => { d.open = true; });
  // Leave no button mid hover transition when axe samples colours.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
}

const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const scheme of ['light', 'dark']) {
  test(`release-gate: axe clean and no overflow in ${scheme}, before and after use`, async () => {
    const { context, page, errors } = await open({ colorScheme: scheme, viewport: { width: 390, height: 900 } });
    const axe = async () => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`);
    assert.deepEqual(await axe(), []);
    assert.ok((await overflow(page)) <= 0, 'overflow before');
    await interact(page);
    assert.deepEqual(await axe(), []);
    assert.ok((await overflow(page)) <= 0, 'overflow after');
    assert.deepEqual(errors, []);
    await context.close();
  });
}

test('release-gate: gate, signing, tamper and customer view work', async () => {
  const { context, page, errors } = await open({ viewport: { width: 1440, height: 900 } });
  assert.match(await page.locator('#banner').innerText(), /Verified/);
  assert.match(await page.locator('#strip').innerText(), /v14/);

  // c3 fails the data policy until that check is switched off.
  await page.click('button[data-act="select"][data-id="c3"]');
  assert.match(await page.locator('#gate-out .verdict').innerText(), /blocked/);
  await page.uncheck('#r-pol');
  assert.match(await page.locator('#gate-out .verdict').innerText(), /clear to ship/);
  await page.check('#r-pol');

  await page.click('button[data-act="select"][data-id="c1"]');
  assert.equal(await page.locator('button[data-act="select"][data-id="c1"]').getAttribute('aria-pressed'), 'true');
  await page.click('button[data-act="promote"]');
  await page.waitForFunction(() => document.querySelectorAll('#ledger .entry').length === 4);
  assert.match(await page.locator('#strip').innerText(), /v15/);

  await page.click('#btn-tamper');
  await page.waitForFunction(() => document.querySelector('#banner').classList.contains('bad'));
  assert.match(await page.locator('#banner').innerText(), /Broken/);
  assert.equal(await page.locator('#ledger .entry.broken').count(), 1);
  assert.equal(await page.locator('#ledger .entry.untrusted').count(), 2);
  await page.click('#btn-tamper');
  await page.waitForFunction(() => !document.querySelector('#banner').classList.contains('bad'));

  await page.selectOption('#pin', 'v13');
  assert.match(await page.locator('#cust-out').innerText(), /v13 to v15/);
  await page.click('button[data-act="accept"]');
  assert.match(await page.locator('#cust-out').innerText(), /Up to date/);

  assert.deepEqual(errors, []);
  await context.close();
});

test('release-gate: status marks differ by shape, not colour', async () => {
  const { context, page } = await open({ viewport: { width: 1440, height: 900 } });
  const look = (sel) => page.locator(sel).first().evaluate((el) => {
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, color: cs.color, glyph: el.textContent.trim()[0] };
  });
  const ok = await look('#gate-out .mk.ok');
  const bad = await look('#cands .mk.bad');
  assert.equal(ok.glyph, '✓');
  assert.equal(bad.glyph, '✕');
  assert.notEqual(ok.bg, bad.bg, 'fail mark should be inverted');
  // Every colour on the page is a grey.
  const coloured = await page.evaluate(() => {
    const out = new Set();
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      for (const c of [cs.color, cs.backgroundColor, cs.borderTopColor]) {
        const m = c.match(/\d+(\.\d+)?/g);
        if (m && !(m[0] === m[1] && m[1] === m[2])) out.add(c);
      }
    }
    return [...out];
  });
  assert.deepEqual(coloured, []);
  await context.close();
});
