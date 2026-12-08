// Shared behaviour for every page: theme toggle and current-page nav marking.
// Loaded as a module; no exports. The page works without it.

const root = document.documentElement;
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const isTheme = (value) => value === 'light' || value === 'dark';

// The head script only applies "light" or "dark"; drop anything else
// (the old site may have stored other values).
if (!isTheme(root.dataset.theme)) delete root.dataset.theme;

const effectiveTheme = () => (isTheme(root.dataset.theme) ? root.dataset.theme : darkQuery.matches ? 'dark' : 'light');

// The theme-color metas follow the OS through their media attribute; a stored
// choice overrides both so the browser chrome matches the page.
const THEME_COLOR = { light: '#ffffff', dark: '#101010' };

function syncThemeColor() {
  const metas = document.querySelectorAll('meta[name="theme-color"]');
  for (const meta of metas) {
    const own = (meta.getAttribute('media') ?? '').includes('dark') ? 'dark' : 'light';
    meta.setAttribute('content', THEME_COLOR[isTheme(root.dataset.theme) ? root.dataset.theme : own]);
  }
}

function wireThemeToggle(button) {
  button.hidden = false; // shown only when JS can make it work
  const sync = () => {
    const dark = effectiveTheme() === 'dark';
    button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  };

  button.addEventListener('click', () => {
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    syncThemeColor();
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Storage can be blocked; the choice still applies to this page view.
    }
    sync();
  });

  if (darkQuery.addEventListener) darkQuery.addEventListener('change', sync);
  else if (darkQuery.addListener) darkQuery.addListener(sync);
  sync();
}

// "/", "/about" and "/about.html" should all compare equal to their file.
function normalisePath(pathname) {
  if (pathname.endsWith('/')) return pathname + 'index.html';
  if (!/\.[a-z0-9]+$/i.test(pathname)) return pathname + '.html';
  return pathname;
}

function markCurrentNav() {
  const here = normalisePath(window.location.pathname);
  for (const link of document.querySelectorAll('.site-nav nav a[href]')) {
    const href = link.getAttribute('href');
    if (href.includes('#')) continue;
    if (normalisePath(new URL(href, document.baseURI).pathname) === here) {
      link.setAttribute('aria-current', 'page');
    }
  }
}

markCurrentNav();
syncThemeColor();
const toggle = document.querySelector('.theme-toggle');
if (toggle) wireThemeToggle(toggle);
