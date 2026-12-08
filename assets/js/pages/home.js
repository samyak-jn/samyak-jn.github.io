// Home page: replace the static talks fallback with the newest five events.
// If the data cannot be loaded, the fallback link to about.html stays.

import { loadJSONList, readingMinutes, talkLabel } from '../lib/content.js';

const LIMIT = 5;

function talkRow(conf) {
  const { heading, meta } = talkLabel(conf);
  const li = document.createElement('li');
  li.className = 'list-row';
  const when = document.createElement('span');
  when.className = 'list-row__meta';
  when.textContent = meta;
  const what = document.createElement('span');
  what.className = 'talk-list__heading';
  what.textContent = heading;
  li.append(when, what);
  return li;
}

async function renderTalks() {
  const list = document.getElementById('talk-list');
  if (!list) return;
  try {
    const confs = await loadJSONList('data/conferences');
    if (!confs.length) return;
    list.replaceChildren(...confs.slice(0, LIMIT).map(talkRow));
  } catch {
    // Keep the static fallback.
  }
}

// The static markup shows "Part N". Add reading minutes once they are computed.
async function renderSeriesMinutes() {
  const links = document.querySelectorAll('.series__link[href*="slug="]');
  if (!links.length) return;
  try {
    const posts = await loadJSONList('data/posts');
    await Promise.all([...links].map(async (a) => {
      const slug = new URL(a.href).searchParams.get('slug');
      const post = posts.find((p) => p.slug === slug);
      const meta = a.querySelector('.series__meta');
      if (!post?.contentFile || !meta) return;
      const res = await fetch(post.contentFile);
      if (!res.ok) return;
      meta.textContent = `${meta.textContent.trim()} · ${readingMinutes(await res.text())} min`;
    }));
  } catch {
    // Keep the static "Part N" labels.
  }
}

renderTalks();
renderSeriesMinutes();
