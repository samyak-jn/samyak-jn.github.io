// Home page: replace the static talks fallback with the newest five events.
// If the data cannot be loaded, the fallback link to about.html stays.

import { loadJSONList, talkLabel } from '../lib/content.js';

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

renderTalks();
