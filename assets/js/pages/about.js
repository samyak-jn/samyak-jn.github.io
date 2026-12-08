import { loadJSONList, talkBody, talkLabel } from '../lib/content.js';

const list = document.getElementById('conferences-list');

async function render() {
  let talks;
  try {
    talks = await loadJSONList('data/conferences');
  } catch (e) {
    return; // keep the static fallback
  }
  if (!list || !talks.length) return;
  list.replaceChildren(...talks.map((conf) => {
    const li = document.createElement('li');
    li.className = 'list-row';
    const m = document.createElement('span');
    m.className = 'list-row__meta';
    m.textContent = talkLabel(conf).meta;
    li.append(m, talkBody(document, conf, conf.link || null));
    return li;
  }));
  // The list was static when the browser tried to honour the hash; do it again.
  if (location.hash === '#conferences') document.getElementById('conferences')?.scrollIntoView();
}

render();
