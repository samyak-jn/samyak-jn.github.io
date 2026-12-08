// Shared behaviour for every page: theme toggle and current-page nav marking.
// Loaded as a module; no exports. The page works without it.

const root = document.documentElement;
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

const effectiveTheme = () => root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');

function wireThemeToggle(button) {
  const sync = () => {
    const dark = effectiveTheme() === 'dark';
    button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    button.setAttribute('aria-pressed', String(dark));
  };

  button.addEventListener('click', () => {
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Storage can be blocked; the choice still applies to this page view.
    }
    sync();
  });

  darkQuery.addEventListener('change', sync);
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

const toggle = document.querySelector('.theme-toggle');
if (toggle) wireThemeToggle(toggle);
markCurrentNav();
