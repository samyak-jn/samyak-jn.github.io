// Pure data helpers shared by the page scripts. No DOM access; only
// loadJSONList touches the network (global fetch).

export function readingMinutes(markdown, wpm = 220) {
  const prose = String(markdown ?? '').replace(/^```[\s\S]*?^```/gm, ' ');
  const words = prose.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / wpm));
}

const yearOf = (date) => String(date ?? '').slice(0, 4);

export function talkLabel(conf) {
  const heading = conf.talk
    ? `${conf.title} · ${conf.talk}`
    : (conf.type ? `${conf.title} · ${conf.type}` : conf.title);
  const meta = conf.location != null
    ? `${yearOf(conf.date)} · ${conf.location}`
    : yearOf(conf.date);
  return { heading, meta };
}

// Newest first. Different years: by year. Same year and both dates carry more
// than a year: by full string. Otherwise (a bare year is involved) a tie, so
// the higher numeric id comes first.
export function byDateDesc(a, b) {
  const da = String(a.date ?? ''), db = String(b.date ?? '');
  const ya = parseInt(yearOf(da), 10) || 0, yb = parseInt(yearOf(db), 10) || 0;
  if (ya !== yb) return yb - ya;
  if (da.length > 4 && db.length > 4 && da !== db) return da < db ? 1 : -1;
  return (parseInt(b.id, 10) || 0) - (parseInt(a.id, 10) || 0);
}

export function groupByYear(posts) {
  const groups = new Map();
  for (const post of [...posts].sort(byDateDesc)) {
    const year = parseInt(yearOf(post.date), 10);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(post);
  }
  return [...groups.entries()]
    .sort((x, y) => y[0] - x[0])
    .map(([year, list]) => ({ year, posts: list }));
}

export function seriesNav(posts, post) {
  if (!post || !post.series) return null;
  const parts = posts
    .filter((p) => p.series === post.series)
    .sort((x, y) => x.part - y.part);
  const idx = parts.findIndex((p) => p.slug === post.slug);
  if (idx === -1) return null;
  return {
    series: post.series,
    part: post.part,
    total: parts.length,
    prev: parts[idx - 1] ?? null,
    next: parts[idx + 1] ?? null,
  };
}

export async function loadJSONList(dir) {
  const res = await fetch(`${dir}/index.json`);
  if (!res.ok) throw new Error(`Failed to load ${dir}/index.json`);
  const ids = await res.json();
  const items = await Promise.all(ids.map(async (id) => {
    try {
      const r = await fetch(`${dir}/${id}.json`);
      if (!r.ok) return null;
      return await r.json();
    } catch {
      return null;
    }
  }));
  return items.filter((it) => it && !it.hidden).sort(byDateDesc);
}
