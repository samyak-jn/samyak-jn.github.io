import { loadJSONList, readingMinutes, seriesNav } from '../lib/content.js';
import { renderMarkdown } from '../lib/markdown.js';

const root = document.getElementById('post');
const SUFFIX = ' | Samyak Jain';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
};

const link = (href, className, text) => {
  const a = el('a', className, text);
  a.setAttribute('href', href);
  return a;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Same style as the blog list ("Dec 9"), with the year added.
function longDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  return m ? `${MONTHS[+m[2] - 1]} ${+m[3]}, ${m[1]}` : String(date ?? '');
}

const postHref = (post) => `post.html?slug=${encodeURIComponent(post.slug)}`;

function showNotFound() {
  document.title = `Post not found${SUFFIX}`;
  if (!document.querySelector('meta[name="robots"]')) {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex';
    document.head.append(robots);
  }
  const back = link('blog.html', 'post__back', 'All writing');
  const p = el('p', null, 'That link does not point to a post. ');
  p.append(link('blog.html', null, 'Back to all writing'), '.');
  root.replaceChildren(back, el('h1', null, 'Post not found'), p);
}

// The series covers are all 1080x1350; other covers get their size on load.
const KNOWN_SIZES = { 'assets/images/releng-series/': [1080, 1350] };

function sizeOnLoad(img) {
  const apply = () => {
    if (!img.naturalWidth) return;
    img.setAttribute('width', img.naturalWidth);
    img.setAttribute('height', img.naturalHeight);
  };
  if (img.complete) apply();
  else img.addEventListener('load', apply, { once: true });
  // Until the real size is known, a placeholder keeps the attributes present.
  if (!img.hasAttribute('width')) {
    img.setAttribute('width', '800');
    img.setAttribute('height', '600');
  }
}

// Posts often repeat the cover as their first image. Show it once.
function stripLeadingMarkdown(md, image, title) {
  let body = String(md).replace(/\r\n/g, '\n').replace(/^\s+/, '');
  const heading = body.match(/^# (.*)\n+/);
  if (heading && heading[1].trim().toLowerCase() === String(title).trim().toLowerCase()) {
    body = body.slice(heading[0].length); // the page h1 already shows the title
  }
  if (image) {
    const first = body.match(/^!\[[^\]]*\]\(([^)]+)\)[ \t]*(\n+|$)/);
    if (first && first[1].replace(/^\.?\//, '') === image.replace(/^\.?\//, '')) {
      body = body.slice(first[0].length);
    }
  }
  return body;
}

function buildSeriesNav(info) {
  if (!info || (!info.prev && !info.next)) return null;
  const nav = el('nav', 'post__series');
  nav.setAttribute('aria-label', 'Series');
  nav.append(el('p', 'post__series-label', `${info.series}, part ${info.part} of ${info.total}`));
  const list = el('ul', 'post__series-links');
  for (const [label, target] of [['Previous', info.prev], ['Next', info.next]]) {
    if (!target) continue;
    const li = el('li');
    li.append(link(postHref(target), null, `${label}: ${target.title}`));
    list.append(li);
  }
  nav.append(list);
  return nav;
}

async function render(post, posts) {
  const res = await fetch(post.contentFile);
  if (!res.ok) throw new Error(`Failed to load ${post.contentFile}`);
  const md = await res.text();
  const info = seriesNav(posts, post);

  document.title = `${post.title}${SUFFIX}`;
  if (post.excerpt) {
    document.querySelector('meta[name="description"]')?.setAttribute('content', post.excerpt);
  }

  const header = el('header', 'post__header');
  header.append(link('blog.html', 'post__back', 'All writing'));
  if (info) {
    header.append(el('p', 'kicker post__series-line', `Part ${info.part} of ${info.total} in ${info.series}`));
  }
  header.append(el('h1', null, post.title));
  // "Dec 9, 2026, 8 min read" on one line, tags on the next.
  const meta = el('p', 'post__meta');
  const time = el('time', null, longDate(post.date));
  time.dateTime = String(post.date ?? '').slice(0, 10);
  meta.append(time, `, ${readingMinutes(md)} min read`);
  if (post.tags?.length) {
    meta.append(el('br'), `Tags: ${post.tags.join(', ')}`);
  }
  header.append(meta);

  const parts = [header];

  if (post.image) {
    const fig = el('figure', 'figure post__cover-wrap');
    const img = el('img', 'post__cover');
    img.src = post.image;
    img.alt = '';
    img.decoding = 'async';
    const known = Object.entries(KNOWN_SIZES).find(([dir]) => post.image.startsWith(dir));
    if (known) {
      img.width = known[1][0];
      img.height = known[1][1];
    } else {
      sizeOnLoad(img);
    }
    fig.append(img);
    parts.push(fig);
  }

  const prose = el('div', 'prose');
  prose.innerHTML = renderMarkdown(stripLeadingMarkdown(md, post.image, post.title));
  prose.querySelectorAll('img').forEach(sizeOnLoad);
  parts.push(prose);

  const nav = buildSeriesNav(info);
  if (nav) parts.push(nav);

  root.replaceChildren(...parts);
}

async function init() {
  const loading = el('p', null, 'Loading post…');
  loading.setAttribute('role', 'status');
  root.replaceChildren(loading);
  const params = new URLSearchParams(location.search);
  const key = params.get('slug') ?? params.get('id');
  if (!key) return showNotFound();
  let posts;
  try {
    posts = await loadJSONList('data/posts');
  } catch {
    return showNotFound();
  }
  const post = posts.find((p) => p.slug === key) ?? posts.find((p) => String(p.id) === key);
  if (!post) return showNotFound();
  try {
    await render(post, posts);
  } catch {
    showNotFound();
  }
}

init();
