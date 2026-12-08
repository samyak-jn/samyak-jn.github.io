// Accessibility-only Lighthouse run over every page, desktop and mobile.
// Not part of `npm test`. Exits non-zero if any score is below 95.
import { chromium } from 'playwright';
import { launch } from 'chrome-launcher';
import lighthouse, { desktopConfig } from 'lighthouse';
import { startServer } from './serve.mjs';

const PAGES = [
  '/index.html',
  '/about.html',
  '/blog.html',
  '/post.html?slug=koji-bodhi-pungi-field-guide',
  '/contact.html',
  '/release-gate/index.html',
];
const MIN = 95;

process.env.CHROME_PATH ||= chromium.executablePath();
const server = await startServer();
const chrome = await launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });
let failed = false;
try {
  for (const preset of ['desktop', 'mobile']) {
    for (const page of PAGES) {
      const result = await lighthouse(
        server.url + page,
        { port: chrome.port, onlyCategories: ['accessibility'], output: 'json', logLevel: 'error' },
        preset === 'desktop' ? desktopConfig : undefined,
      );
      const score = Math.round(result.lhr.categories.accessibility.score * 100);
      if (score < MIN) {
        failed = true;
        const bad = Object.values(result.lhr.audits).filter((a) => a.score === 0).map((a) => a.id);
        console.log(`FAIL ${preset} ${page}: ${score} (${bad.join(', ')})`);
      } else {
        console.log(`ok   ${preset} ${page}: ${score}`);
      }
    }
  }
} finally {
  await chrome.kill();
  await server.close();
}
process.exit(failed ? 1 : 0);
