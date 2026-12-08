import { loadJSONList, groupByYear, readingMinutes } from '../lib/content.js';

const $ = (id) => document.getElementById(id);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function shortDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  return m ? `${MONTHS[+m[2] - 1]} ${+m[3]}` : '';
}

const href = (post) => `post.html?slug=${encodeURIComponent(post.slug)}`;

async function fetchMinutes(post) {
  try {
    const res = await fetch(post.contentFile);
    if (!res.ok) return null;
    return readingMinutes(await res.text());
  } catch {
    return null;
  }
}

async function init() {
  let posts;
  try {
    posts = await loadJSONList('data/posts');
  } catch {
    $('load-error').hidden = false;
    return;
  }
  const timeSetters = new Map(); // post.id -> (minutes) => void

  const state = { query: '', tag: null };
  const entries = []; // { post, node } for every row and series item
  const listEl = $('post-list');

  // Year groups.
  const groups = [];
  for (const { year, posts: yearPosts } of groupByYear(posts)) {
    const group = el('section', 'year');
    group.appendChild(el('h2', 'year__title', String(year)));
    const ul = el('ul', 'year__list');
    for (const post of yearPosts) {
      const li = el('li', 'list-row');
      li.appendChild(el('span', 'list-row__meta', shortDate(post.date)));
      const body = el('div', 'post');
      const a = el('a', 'post__title', post.title);
      a.href = href(post);
      body.appendChild(a);
      if (post.excerpt) body.appendChild(el('p', 'post__excerpt', post.excerpt));
      const rowSetter = (n) => body.appendChild(el('p', 'post__time', `${n} min read`));
      timeSetters.set(post.id, [rowSetter]);
      li.appendChild(body);
      ul.appendChild(li);
      entries.push({ post, node: li, row: true });
    }
    group.appendChild(ul);
    listEl.appendChild(group);
    groups.push({ group, items: ul.children });
  }

  // Pinned series.
  const seriesPosts = posts.filter((p) => p.series === 'How Fedora ships').sort((a, b) => a.part - b.part);
  const seriesEl = $('series');
  const seriesItems = $('series-list').children;
  for (const post of seriesPosts) {
    const li = el('li', 'series__item');
    const a = el('a', 'series__link');
    a.href = href(post);
    const metaEl = el('span', 'series__meta', `Part ${post.part} of ${seriesPosts.length}`);
    timeSetters.get(post.id)?.push((n) => { metaEl.textContent += `, ${n} min read`; });
    a.appendChild(metaEl);
    a.appendChild(el('strong', 'series__name', post.title));
    li.appendChild(a);
    $('series-list').appendChild(li);
    entries.push({ post, node: li, row: false });
  }

  // Tag filters.
  const counts = new Map();
  for (const t of posts.flatMap((p) => p.tags ?? [])) counts.set(t, (counts.get(t) ?? 0) + 1);
  const tags = [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([t]) => t);
  const filters = $('filters');
  const buttons = ['All', ...tags].map((label) => {
    const b = el('button', null, label);
    b.type = 'button';
    b.setAttribute('aria-pressed', label === 'All' ? 'true' : 'false');
    b.dataset.tag = label === 'All' ? '' : label;
    filters.appendChild(b);
    return b;
  });

  function apply() {
    const q = state.query.trim().toLowerCase();
    let shown = 0;
    for (const { post, node, row } of entries) {
      const ok = (!state.tag || (post.tags ?? []).includes(state.tag))
        && (!q || `${post.title} ${post.excerpt ?? ''} ${(post.tags ?? []).join(' ')}`.toLowerCase().includes(q));
      node.hidden = !ok;
      if (ok && row) shown++;
    }
    for (const { group, items } of groups) {
      group.hidden = ![...items].some((li) => !li.hidden);
    }
    seriesEl.hidden = ![...seriesItems].some((li) => !li.hidden);
    $('empty').hidden = shown > 0;
    const total = entries.filter((e) => e.row).length;
    $('result-count').textContent = shown === 0
      ? 'No posts match.'
      : shown === total ? `${total} posts` : `${shown} of ${total} posts`;
  }

  $('q').addEventListener('input', (e) => { state.query = e.target.value; apply(); });
  filters.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.tag = b.dataset.tag || null;
    buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    apply();
  });
  $('clear').addEventListener('click', () => {
    state.query = '';
    state.tag = null;
    $('q').value = '';
    buttons.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.tag === '')));
    apply();
    $('q').focus();
  });

  for (const id of ['q', 'filters']) $(id).hidden = false;
  document.querySelector('label[for="q"]').hidden = false;
  apply();

  // Reading times fill in as each fetch resolves.
  for (const post of posts) {
    fetchMinutes(post).then((n) => {
      if (n != null) timeSetters.get(post.id)?.forEach((set) => set(n));
    });
  }
}

init();
