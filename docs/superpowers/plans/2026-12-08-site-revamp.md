# samyak-jn.com revamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild every page of samyak-jn.com as a personal portfolio on the Rawhide Line system, readable on phones and fine without JavaScript.

**Architecture:** Static HTML pages share one CSS layer (tokens, base, components) and one small site script. The nav and footer are plain markup copied into each page, not injected by JS. Small pure ES modules handle data (reading time, talk labels, grouping, series, markdown), and `node --test` unit-tests them. A Playwright and axe check script then sweeps every page at 390 and 1440 px in both themes.

**Tech Stack:** HTML, CSS custom properties, vanilla ES modules, IBM Plex Sans and Mono as self-hosted woff2. For tests only: Node 24 `node:test`, `playwright`, `@axe-core/playwright`, with dev dependencies in `tests/package.json`, never loaded by the site.

**Spec:** `docs/superpowers/specs/2026-12-08-site-revamp-design.md`. The mockups are the source of truth for look and copy: `docs/superpowers/mockups/Main.dc.html` (desktop home), `HomePhone.dc.html`, `BlogPhone.dc.html` and `PostPhone.dc.html`. Their `/_blob/...` image URLs will not resolve, so map them to the files in Task 2.

## Global Constraints

- No framework, bundler or build step. The site is served as-is by GitHub Pages from branch `v2.0`. Work on `revamp/rawhide-line`, commit per task, and never push.
- Keep these URLs: `index.html`, `about.html` (and the anchor `#conferences`), `blog.html`, `post.html?slug=…`, `contact.html`, `release-gate/`, `portfolio.html` (as a redirect), and `CNAME`. Do not touch `release-gate/`.
- **Tokens, light:** `--paper #f6f3ee`, `--raised #fbfaf7`, `--ink #1e2327`, `--graphite #4a4f55`, `--rule #d9d3c9`, `--clay #b4532a`, `--link #9c4522`, `--clay-tint #f1e2d8`, `--go #2f7a4f`.
- **Tokens, dark:** `--paper #15171a`, `--raised #1e2327`, `--ink #ece8e1`, `--graphite #b9b4ab`, `--rule #343a40`, `--clay #e08a5f`, `--link #e08a5f`, `--clay-tint #3a2a22`, `--go #6fbf8f`.
- **Type:** IBM Plex Sans 400/600 and IBM Plex Mono 400/500, `font-display: swap`. Root font size stays at the browser default; set sizes in `rem`.
- **Shape:** square corners, 1px hairline rules in `--rule`, no shadows, no gradients, one clay accent. Transitions last at most 200ms, and there are none under `prefers-reduced-motion: reduce`.
- **Theme:** follows `prefers-color-scheme` with no JS needed. The toggle writes `localStorage['theme']` as `light` or `dark` and sets `html[data-theme]`, and an inline head script applies the stored value before first paint.
- **Phones:** at 390px, no horizontal page scroll (`scrollWidth <= innerWidth`), every tap target at least 44×44px, nothing that only works on hover, and no `vh` units for layout.
- **Content must work without JS.** Never hide content with `opacity: 0` until a script runs. No typing effects, counters, tilt or flip.
- **Copy:** real facts only, written in plain first person. No "passionate" and no stock taglines. Never show a bracketed placeholder such as `[talk title]` on the live site. Drop the mockup heading "Travel, cooking, long conversations" and use "Away from the terminal".
- **Email and social links:** email `samyak.jn11@gmail.com`; GitHub `https://github.com/samyak-jn`, LinkedIn `https://www.linkedin.com/in/samyak-jn`, X `https://x.com/jnsamyak`.
- **Résumé:** link to `assets/resume/Samyak_Jain_Resume.pdf`, which is the version without the phone number. Never commit `/home/jnsamyak/Downloads/PD_Samyak_Jain_Resume.pdf`, and never commit the phone number itself (tests look for the pattern `/\+91|\b\d{10}\b/`, never the literal).
- **Images:** every `<img>` has `alt`, `width` and `height`. Images below the fold use `loading="lazy"`. Post covers are never cropped (`object-fit` is not `cover`, and no fixed-height box).

## Review Focus

1. **JS off, or a JSON fetch fails.** Home must still show the hero, Now strip, work, path, writing and contact. The talks section falls back to a link to `about.html#conferences`. Test: `e2e: home readable without JS` (Task 9).
2. **Bad or missing slug.** `post.html?slug=nope` and a bare `post.html` show "Post not found" with a link to `blog.html`, not a blank page or a spinner. Test: `e2e: unknown slug shows not-found` (Task 9). Implemented in Task 6.
3. **Long content at 390px.** Every post, including long code lines and URLs, must leave the page with no horizontal scroll. Code blocks scroll on their own. Test: `e2e: every post fits at 390` (Task 9). CSS in Tasks 1 and 6.
4. **Dark OS preference on first visit.** The page renders dark with no light flash, a stored choice beats the OS setting, and the toggle survives a reload. Test: `e2e: theme follows OS and persists` (Task 9). Implemented in Task 1.
5. **Blog search with zero matches.** It shows "No posts match." and a "Clear" button that restores every post. Pinned series and year groups hide or show to match the results, so there are no empty year headings. Test: `e2e: blog zero results and clear` (Task 9). Implemented in Task 5.

---

## File map

```
_config.yml                      NEW  Jekyll exclude: docs, tests, node_modules, README.md, COMMIT_GUIDE.md
assets/fonts/*.woff2             NEW  4 files (Task 1)
assets/css/tokens.css            NEW  colour, type, spacing tokens, both themes
assets/css/base.css              REWRITE  reset, body type, links, focus ring, reduced motion
assets/css/components.css        NEW  nav, footer, button, section head, timeline, chip, figure, list-row, code
assets/css/pages/{home,blog,post,about,contact}.css   NEW  one per page, owned by that page's task
assets/js/site.js                NEW  theme toggle, current-nav marking
assets/js/lib/content.js         NEW  pure data helpers (unit-tested)
assets/js/lib/markdown.js        NEW  markdown → HTML (port of blog.js formatContent, unit-tested)
assets/js/pages/{home,blog,post,about}.js            NEW  one per page
assets/images/web/*              NEW  resized, metadata-stripped copies (Task 2)
assets/resume/Samyak_Jain_Resume.pdf                 NEW
data/conferences/{7,8,9}.json    NEW; 1–6 edited; index.json edited
data/posts/{15,16,17}.json       EDIT add series/part
data/projects/                   DELETE
portfolio.html                   REWRITE to redirect
index.html about.html blog.html post.html contact.html   REWRITE
assets/css/{layout,theme,animations,enhancements,opensource}.css, assets/js/{main,animations,utils,blog}.js   DELETE (Task 8)
tests/package.json, tests/unit/*.test.mjs, tests/e2e/site.test.mjs, tests/serve.mjs   NEW
```

## Order and parallelism

Tasks 0 → 1 → 2 → 3 run in sequence, by one implementer. Tasks 4, 5, 6 and 7 are independent and can run in parallel. Each one edits only its own page HTML, its own `assets/css/pages/<page>.css` and its own `assets/js/pages/<page>.js`. They must **not** edit `tokens.css`, `base.css`, `components.css`, `site.js` or `lib/*`. If a task needs a shared component, it notes that in its report, and the controller adds it before Task 8. Tasks 8 and 9 come last.

---

### Task 0: Branch, test harness, Jekyll excludes

**Files:**
- Create: `_config.yml`, `tests/package.json`, `tests/serve.mjs`, `tests/unit/smoke.test.mjs`
- Add: `docs/superpowers/**` (already copied onto branch `revamp/rawhide-line`)

**Interfaces:**
- Produces: `startServer(): Promise<{ url: string, close(): Promise<void> }>` in `tests/serve.mjs`. It serves the repo root on a random free port using Node `http`, with correct MIME types for `.html .css .js .mjs .json .md .png .jpg .jpeg .webp .woff2 .pdf .svg`. Later e2e tests use it.
- Produces: `npm --prefix tests test` runs `node --test tests/unit tests/e2e`.

- [ ] **Step 1:** Write `_config.yml` with `exclude: [docs, tests, node_modules, README.md, COMMIT_GUIDE.md, .travis.yml]` and nothing else. This keeps the plan, spec and tests off the public site, since Pages runs Jekyll by default.
- [ ] **Step 2:** Write `tests/package.json` (private, `"type": "module"`, devDependencies `playwright`, `@axe-core/playwright` and `lighthouse`, script `"test": "node --test unit/ e2e/"`). Run `npm --prefix tests install && npx --prefix tests playwright install chromium`. Confirm `node_modules` is already listed in `.gitignore`.
- [ ] **Step 3:** Write `tests/unit/smoke.test.mjs`. It starts the server, fetches `/index.html` and `/data/posts/index.json`, and asserts status 200 and the content types `text/html` and `application/json`.
- [ ] **Step 4:** Run `npm --prefix tests test`. Expected: 1 passing.
- [ ] **Step 5:** Commit `_config.yml tests/ docs/superpowers` with the message `chore: add plan, spec, test harness and Jekyll excludes`.

---

### Task 1: Shared layer (fonts, tokens, base, components, site.js, page shell)

**Files:**
- Create: `assets/fonts/IBMPlexSans-{Regular,SemiBold}.woff2` and `IBMPlexMono-{Regular,Medium}.woff2`, Latin subset. Take them from `npm pack @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono` in the scratchpad, copying the `latin-400-normal` and `latin-600-normal` files (for Mono, `latin-400` and `latin-500`). Commit the OFL licence text as `assets/fonts/OFL.txt`.
- Create: `assets/css/tokens.css`, `assets/css/components.css`, `assets/js/site.js`, `tests/fixtures/shell.html`
- Rewrite: `assets/css/base.css`
- Test: `tests/e2e/shell.test.mjs`

**Interfaces:**
- Produces the **page shell**, which every page copies verbatim. It lives in `tests/fixtures/shell.html`:
  - **Head:** charset and `viewport`; an inline script `(()=>{const t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t})()`; then links to `tokens.css`, `base.css` and `components.css` in that order, then `pages/<page>.css`; then `<link rel="preload" as="font" type="font/woff2" crossorigin>` for Plex Sans Regular only.
  - **Body:** `<a class="skip" href="#main">Skip to content</a>`.
  - **Header:** `<header class="site-nav">` contains `<a class="site-nav__name" href="index.html">Samyak Jain</a>` and `<nav aria-label="Main"><ul>`. The links are `about.html` (about), `index.html#work` (work), `blog.html` (writing), `about.html#conferences` (talks) and `contact.html` (contact). It also holds `<button class="theme-toggle" type="button" aria-label="Switch to dark theme">`.
  - **Footer:** `<footer class="site-footer">` is the dark contact block. It holds the heading "Hiring, a talk, or a Fedora question?", the email link, the Résumé (PDF) link and the GitHub, LinkedIn and X links, plus `© 2026 Samyak Jain`.
- Produces these **component classes**, used by Tasks 4–7:
  - `.wrap` (max-width 72rem with side padding) and `.wrap--read` (max-width 68ch).
  - `.kicker` (Plex Mono, uppercase, 0.75rem, letter-spacing, graphite).
  - `.section` with a `.section__head`: an `h2` plus an optional `.section__more` link, sitting on a hairline top rule.
  - `.btn` and `.btn--primary` (clay fill, paper text), both at least 44px tall.
  - `.list-row`: a hairline-separated row with `.list-row__meta` in mono on the left and the title on the right, stacking at 640px and below.
  - `.timeline`, `.timeline__item` and `.timeline__item--current` (the clay dot): vertical below 900px, two-column at 900px and above.
  - `.chip` (mono, hairline border).
  - `.figure` and `.figure figcaption`.
  - `.prose` (post body typography, `pre` with `overflow-x:auto`, and `img{max-width:100%;height:auto}`).
  - `.visually-hidden`.
- Nav layout: one row at >=900px; below that the name + theme button sit on row 1 and the five links wrap on row 2 (no hamburger, no JS needed).
- Produces `assets/js/site.js`, a module with no exports. On load it wires `.theme-toggle`: it flips `html[data-theme]`, writes `localStorage.theme`, and updates `aria-label` and `aria-pressed`. It also sets `aria-current="page"` on the nav link whose `href` matches `location.pathname`, with `/` mapping to `index.html`. Links with a `#` never get `aria-current`.
- **Breakpoints**, the only ones the layer uses: 640px and 900px.

- [ ] **Step 1: Write the failing test `tests/e2e/shell.test.mjs`** against `/tests/fixtures/shell.html`:
  - **At 390px:** `scrollWidth <= innerWidth`, and every `a` and `button` inside `.site-nav` has a bounding box of at least 44×44.
  - **With `colorScheme:'dark'`:** the computed `background-color` of `body` is `rgb(21, 23, 26)`. With `colorScheme:'light'` it is `rgb(246, 243, 238)`.
  - **Toggle:** after clicking `.theme-toggle` and reloading, `html.dataset.theme` is the flipped value.
  - **Reduced motion:** with `reducedMotion:'reduce'`, the computed `transition-duration` of `.btn` is `0s`.
  - **Contrast:** axe reports no violations with impact `serious` or `critical`, in either theme.
  - **No JS:** with `javaScriptEnabled:false`, the nav links are visible.
- [ ] **Step 2:** Run `node --test tests/e2e/shell.test.mjs`. Expected: FAIL (fixture missing).
- [ ] **Step 3:** Implement the fonts, `tokens.css` (light values in `:root`; dark in `@media (prefers-color-scheme: dark){:root:not([data-theme=light])}` and in `[data-theme=dark]`), `base.css`, `components.css`, `site.js` and the fixture. The fixture is the shell with `<base href="/">` added (fixture only, so relative asset paths resolve from `/tests/fixtures/`), plus one of each component so the test exercises them.
- [ ] **Step 4:** Run `node --test tests/e2e/shell.test.mjs`. Expected: PASS.
- [ ] **Step 5:** Commit `assets/fonts assets/css/tokens.css assets/css/base.css assets/css/components.css assets/js/site.js tests/fixtures tests/e2e/shell.test.mjs` with the message `feat: Rawhide Line shared layer and page shell`.

---

### Task 2: Data, images and résumé

**Files:**
- Create: `assets/images/web/`, made with `magick … -strip -resize <W>x\> -quality 82`. `-strip` removes EXIF, including GPS.
  - `portrait.jpg`, from `Samyak-1.jpeg`, max 720w. It is the hero, and the mockup's `portrait-mountains`.
  - `cafe.jpg`, from `samyak-jain.jpg`, max 900w. It is the mockup's `portrait-cafe`.
  - `minidebconf-goa.jpg`, from `goa_minidebconf.png`, max 1000w.
  - `gsoc-mentors.jpg`, from `gsoc_mentors.jpg`, max 1000w.
  - `debconf20-bof.png`, from `android-tools-bof.png`, max 1200w.
  - `devconf-doodle.jpg`, from `doodledevconfin.png`, max 1000w.
  - The releng covers stay at `assets/images/releng-series/*.png`.
- Create: `assets/resume/Samyak_Jain_Resume.pdf`, copied from `/tmp/claude-1000/s/989093994792/scratchpad/resume-out/Samyak_Jain_Resume.pdf`.
- Modify: `data/conferences/1.json`–`6.json` and `index.json`; create `7.json`, `8.json` and `9.json`.
- Modify: `data/posts/15.json`, `16.json` and `17.json`.
- Delete: `data/projects/`.
- Rewrite: `portfolio.html`.
- Test: `tests/unit/data.test.mjs`

**Interfaces (the data schema later tasks read):**
- **Conference:** `{ id, title, type?: string, hidden?: true, location: string|null, date: "YYYY"|"YYYY-MM"|"YYYY-MM-DD", talk?: string, description?: string, image: string|null, link: string|null, tags }`.
  - `title` is the event name and `type` is his role in plain words, left out when unknown.
  - `hidden: true` keeps an entry out of every list on the site.
  - `talk` is present only when the talk's title is known.
  - Every `image` is `null` or a path under `assets/images/web/`.
- **New conference entries:**
  - **7:** `{title:"Flock 2025", type:"Talk on mentoring", location:null, date:"2025"}`
  - **8:** `{title:"DevConf India 2026", type:"Fedora booth", location:null, date:"2026", image:"assets/images/web/devconf-doodle.jpg"}`
  - **9:** `{title:"IndiaFOSS 2026", location:null, date:"2026"}`, with no `type` until Samyak confirms his role.
  - None of the three has a `talk` field until Samyak supplies the titles.
- **Existing conference entries:**
  - Remove `assets/images/profile.jpg` from all of them.
  - Set 6 (MiniDebConf Goa) to `image:"assets/images/web/minidebconf-goa.jpg"`.
  - Set `hidden: true` on 3 (All Things Open 2023) and 5 (Open Source Summit 2023): they are not in the approved mockup and are waiting for Samyak to confirm them.
  - Move the FOSDEM 2024 quoted title into `talk:"Fedora Release Engineering: Scaling Linux Distribution Releases"`.
  - `index.json` lists 1 to 9.
- **Posts 15, 16 and 17:** add `"series":"How Fedora ships"` and `"part"` set to 1, 2 and 3 respectively. Keep `readTime`; the site computes reading time itself, and the field stays only so old consumers keep working.
- **`portfolio.html`:** a minimal page with `<meta http-equiv="refresh" content="0; url=index.html#work">`, a `<link rel="canonical" href="index.html#work">`, and a visible link "Selected work has moved to the home page".

- [ ] **Step 1: Write the failing test `tests/unit/data.test.mjs`:**
  - Every `data/conferences/<id>.json` listed in `index.json` parses, and its `date` matches `/^\d{4}(-\d{2}(-\d{2})?)?$/`.
  - No `image` equals `assets/images/profile.jpg`, and every non-null `image` file exists.
  - No conference string field matches `/\[[^\]]+\]/`.
  - Posts 15, 16 and 17 have `series === "How Fedora ships"` and `part` 1, 2 and 3.
  - `data/projects` does not exist.
  - `assets/resume/Samyak_Jain_Resume.pdf` exists, and its `pdftotext` output does not match `/\+91|\b\d{10}\b/`. Skip this check with a message if `pdftotext` is not installed.
  - Every file in `assets/images/web/` is under 300 KB and has no EXIF block. For JPEGs, there is no `Exif\0\0` marker in the first 64 KB.
- [ ] **Step 2:** Run `node --test tests/unit/data.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Make the image, résumé, data and `portfolio.html` changes listed above. Delete `data/projects/`.
- [ ] **Step 4:** Run `node --test tests/unit/data.test.mjs`. Expected: PASS.
- [ ] **Step 5:** Commit with the message `feat: real conference data, series fields, web images, public résumé`.

---

### Task 3: Content and markdown helpers

**Files:**
- Create: `assets/js/lib/content.js`, `assets/js/lib/markdown.js`
- Test: `tests/unit/content.test.mjs`, `tests/unit/markdown.test.mjs`

**Interfaces (produced, and used by Tasks 4–7):**
- `readingMinutes(markdown: string, wpm = 220): number`. Counts whitespace-separated words outside fenced code blocks: `Math.max(1, Math.ceil(words / wpm))`.
- `talkLabel(conf): { heading: string, meta: string }`.
  - `heading` is `conf.talk` when present. Otherwise it is `` `${conf.title} · ${conf.type}` ``, or just `conf.title` when `type` is missing.
  - `meta` is the 4-digit year, followed by `` ` · ${conf.location}` `` when the location is non-null.
- `byDateDesc(a, b): number`. A comparator on the `date` string. Date-only prefixes compare as their year, so `"2026"` sorts with any 2026 date. On a tie, the higher numeric `id` comes first.
- `groupByYear(posts): Array<{ year: number, posts: Post[] }>`. Newest year first, and posts within a year newest first.
- `seriesNav(posts, post): null | { series: string, part: number, total: number, prev: Post|null, next: Post|null }`.
- `loadJSONList(dir: string): Promise<object[]>`. Fetches `${dir}/index.json`, then each `${dir}/${id}.json`. It drops entries that fail or have `hidden: true` instead of throwing, and returns them sorted with `byDateDesc`.
- `renderMarkdown(md: string): string` in `markdown.js`.
  - It ports the converter from `assets/js/blog.js` `formatContent` and keeps its supported syntax.
  - Output has **no `style` attributes**.
  - Fenced code becomes `<pre tabindex="0"><code>` with the content escaped.
  - A standalone image line becomes `<figure class="figure"><img src alt loading="lazy" decoding="async"></figure>`.
  - Links to `http(s)://` get `rel="noopener"`.
  - `href` values that start with `javascript:` are dropped and become plain text.

- [ ] **Step 1: Write the failing tests:**
  - `readingMinutes`: 440 words gives `2`; `"hi"` gives `1`; a fenced code block of 1000 words plus 10 prose words gives `1`.
  - `talkLabel`: `{title:"Flock 2025",type:"Talk on mentoring",location:"Prague, Czechia",date:"2025-06"}` gives `{heading:"Flock 2025 · Talk on mentoring", meta:"2025 · Prague, Czechia"}`. `{…talk:"X", location:null, date:"2026"}` gives `{heading:"X", meta:"2026"}`. `{title:"IndiaFOSS 2026", location:null, date:"2026"}` gives `{heading:"IndiaFOSS 2026", meta:"2026"}`.
  - `byDateDesc`: ids 8 and 9 both dated `"2026"` sort 9 first.
  - `groupByYear`: posts dated 2024-01-02, 2026-12-09 and 2026-12-01 give `[{year:2026,[12-09,12-01]},{year:2024,…}]`.
  - `seriesNav`: on part 2 of 3, prev is part 1 and next is part 3. A post without `series` gives `null`.
  - `renderMarkdown`: `"<script>x</script>"` renders escaped; the output never matches `/style=/`; ```` ```\na<b\n``` ```` contains `<pre tabindex="0"><code>a&lt;b</code></pre>`; `[x](javascript:alert(1))` contains no `href="javascript`; `![a](p.png)` contains `<figure class="figure"><img src="p.png" alt="a"`.
  - Run all of these against the real `data/posts/17.md` too: the call does not throw, and the output contains `<h2`.
- [ ] **Step 2:** Run `node --test tests/unit`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement both modules as ES modules with named exports and no DOM access (`fetch` only in `loadJSONList`).
- [ ] **Step 4:** Run `node --test tests/unit`. Expected: PASS.
- [ ] **Step 5:** Commit with the message `feat: content and markdown helpers with unit tests`.

---

### Task 4: Home page (`index.html`), parallel

**Files:** Rewrite `index.html`. Create `assets/css/pages/home.css` and `assets/js/pages/home.js`. Test: `tests/e2e/home.test.mjs`.

**Interfaces:** Consumes the shell and component classes (Task 1), the images in `assets/images/web/` (Task 2), and `loadJSONList` and `talkLabel` (Task 3).

**Content:** Copy the text verbatim from `docs/superpowers/mockups/Main.dc.html` (desktop) and `HomePhone.dc.html` (390 layout), in this order:
1. **Hero** (`id="top"`): kicker, `h1` "Hi, I'm Samyak.", both intro paragraphs, and the buttons See my work (`#work`), Email me (`mailto:`) and Résumé (PDF). Use `portrait.jpg`, not lazy, with `fetchpriority="high"`. On a phone it becomes the 88px square beside the H1, as in the HomePhone mockup.
2. **Now strip:** three `list-row`-style cells (WORK, WRITING, STUDYING) with the mockup copy.
3. **Selected work** (`id="work"`): three items.
   - **Shipping Fedora:** `release-path.png` and the "I run the release side of Fedora…" copy. Links to post 15.
   - **Release Gate and Trust Ledger:** a ledger preview in real markup with mono rows, taking 3–4 rows verbatim from `release-gate/index.html` (not the mockup's sample rows). Links to `release-gate/`.
   - **Android SDK tools in Debian, GSoC 2020:** `debconf20-bof.png`.
4. **Path** (`id="path"`): `.timeline` with six items and years exactly as in the mockup. The 2023 item is `--current`. Place `gsoc-mentors.jpg` on 2020 GSoC and `minidebconf-goa.jpg` on 2022. After it, the recognition line.
5. **Writing** (`id="writing"`): heading "How Fedora ships, in three parts" and the three posts, linked as `post.html?slug=<slug>` with their covers uncropped. This is **static HTML**, not fetched.
6. **Talks** (`id="talks"`): heading "On stage and at the booth".
   - The static fallback is `<ul id="talk-list"><li><a href="about.html#conferences">All talks and events</a></li></ul>`.
   - `home.js` replaces it with the newest five from `loadJSONList('data/conferences')`, each as `list-row` with `talkLabel` heading and meta.
   - The DevConf doodle sits alongside as a figure captioned "DevConf India 2026, as a doodle". On a phone it goes below the list.
7. **Away from the terminal** (`id="life"`): `cafe.jpg`, the cooking paragraph from the mockup, and "Been to" chips for Thailand, Vietnam, Nepal, Prague, Budapest, Vienna and Germany.
8. **Footer** from the shell.

- [ ] **Step 1: Write the failing test `tests/e2e/home.test.mjs`:**
  - **At 390 and 1440, in both themes:** no horizontal scroll, and axe finds nothing serious or critical.
  - **Talks:** `#talk-list li` count is 5, and the first item's text contains "IndiaFOSS 2026".
  - **No bracketed text:** `document.body.innerText` does not match `/\[[a-z][^\]]*\]/i`.
  - **Images:** every `img` has non-empty `alt`, `width` and `height`.
  - **No JS:** `h1` text is "Hi, I'm Samyak.", `#work` has 3 items, and `#talk-list a[href="about.html#conferences"]` exists.
- [ ] **Step 2:** Run `node --test tests/e2e/home.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement the page, `home.css` and `home.js`.
- [ ] **Step 4:** Run the test. Expected: PASS. Then take screenshots at 390 and 1440 (light and dark) into the scratchpad and compare them by eye with the mockups.
- [ ] **Step 5:** Commit with the message `feat: personal portfolio home page`.

---

### Task 5: Blog index (`blog.html`), parallel

**Files:** Rewrite `blog.html`. Create `assets/css/pages/blog.css` and `assets/js/pages/blog.js`. Test: `tests/e2e/blog.test.mjs`.

**Interfaces:** Consumes `loadJSONList('data/posts')`, `groupByYear` and `readingMinutes`. It fetches each post's `contentFile` for reading time, in parallel, and leaves the time out of a row whose fetch fails.

**Layout:** as in `BlogPhone.dc.html`.
- **Top:** `h1` "Writing", then a labelled search `<input type="search">`.
- **Tag filters:** a row of `<button aria-pressed>`, built from the union of all post tags. "All" is first, and only one filter is pressed at a time.
- **Pinned "How Fedora ships" block:** parts 1 to 3 with the `release-path.png` thumbnail, uncropped.
- **Year groups:** an `h2` for each year, then `list-row` entries showing date, title, excerpt and "N min read".
- **No JS:** the static HTML holds a `<noscript>` paragraph linking to the three series posts.

- [ ] **Step 1: Write the failing test `tests/e2e/blog.test.mjs`:**
  - **Layout:** no horizontal scroll at 390 or 1440, and axe is clean.
  - **Rows:** the row count equals the length of `data/posts/index.json`, and the first year heading is `2026`.
  - **Search:** typing "compose" leaves only rows whose title or excerpt contains "compose", ignoring case.
  - **Tag filter:** pressing the `fedora` button sets `aria-pressed="true"` on it and shows only posts tagged fedora.
  - **Zero results (Review Focus 5):** typing `zzzz` shows "No posts match." and hides every year heading. Clicking "Clear" restores the full count.
- [ ] **Step 2:** Run `node --test tests/e2e/blog.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement the page, `blog.css` and `blog.js`.
- [ ] **Step 4:** Run the test. Expected: PASS. Then take screenshots at 390 and 1440.
- [ ] **Step 5:** Commit with the message `feat: blog index with search, tags, series and year groups`.

---

### Task 6: Post page (`post.html`), parallel

**Files:** Rewrite `post.html`. Create `assets/css/pages/post.css` and `assets/js/pages/post.js`. Test: `tests/e2e/post.test.mjs`.

**Interfaces:** Consumes `loadJSONList('data/posts')`, `renderMarkdown`, `readingMinutes` and `seriesNav`. It looks a post up by `slug`, and falls back to matching `id` for old links of the form `post.html?slug=15`.

**Layout:** as in `PostPhone.dc.html`, inside the `.wrap--read` column.
- **Header:** back link to `blog.html`, mono meta (date · N min read · tags), and the `h1`.
- **Series:** when the post is in the series, a line reading "Part 2 of 3 · How Fedora ships".
- **Cover:** shown uncropped at its natural aspect ratio.
- **Body:** `.prose` wraps the `renderMarkdown` output.
- **Series navigation:** prev and next links at the end.
- **Head metadata:** set `document.title` to `<title> · Samyak Jain`, and update the `meta[name=description]` content from the excerpt.
- **Not found:** an `h1` "Post not found" with a link to `blog.html`.
- **Loading:** a short "Loading post…" text inside `main`, replaced when the post renders. No spinner.

- [ ] **Step 1: Write the failing test `tests/e2e/post.test.mjs`:**
  - **Series:** `post.html?slug=koji-bodhi-pungi-field-guide` shows its title as the `h1`, "Part 3 of 3", and a previous link to part 2's slug.
  - **Covers:** the cover `img` has computed `object-fit` other than `cover`, and its rendered height divided by width equals the natural ratio within ±0.02.
  - **Every post (Review Focus 3):** at 390, each post in `index.json` has `scrollWidth <= innerWidth`, and every `pre` has computed `overflow-x` set to `auto`.
  - **Not found (Review Focus 2):** `post.html?slug=nope` and `post.html` both show the "Post not found" `h1` and a link to `blog.html`.
  - **Accessibility:** axe is clean in both themes for slug `koji-bodhi-pungi-field-guide`.
- [ ] **Step 2:** Run `node --test tests/e2e/post.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement the page, `post.css` and `post.js`.
- [ ] **Step 4:** Run the test. Expected: PASS. Then take screenshots at 390 and 1440 (dark).
- [ ] **Step 5:** Commit with the message `feat: reading-column post page with series nav`.

---

### Task 7: About and Contact (`about.html`, `contact.html`), parallel

**Files:** Rewrite `about.html` and `contact.html`. Create `assets/css/pages/about.css`, `assets/css/pages/contact.css` and `assets/js/pages/about.js`. Test: `tests/e2e/about-contact.test.mjs`.

**Interfaces:** Consumes `loadJSONList('data/conferences')` and `talkLabel`.

**About:** every fact comes from the spec's "Decided" and "Answered" sections and the résumé. Before writing, read the current `about.html` and keep only what the résumé also supports.
- **Intro:** `h1` "About" and a two-paragraph plain intro, reusing the hero's sentences.
- **Experience:** a `.timeline` covering:
  - Red Hat, Senior Software Engineer & Fedora Release Engineering Lead, Jul 2021–present.
  - Nokia, Associate Software Engineer, Oct 2020–Jun 2021. The line is "Orchestrated the development of the SCM Processor, a key 5G data analysis tool" plus the Nokia Excellence Award.
  - Google Summer of Code, Debian, Jun–Sep 2020, covering Kotlin and Android tools packaging and DebConf20.
- **Education:** MBA, NMIMS, 2025–2027; B.Tech, Amity University, 2017–2021.
- **Recognition and certifications:** a list of two Red Hat Impact Awards, the Nokia Excellence Award, Outreachy mentor, CKAD (May 2023) and CSPO (Mar 2024).
- **Skills:** a plain list taken from the résumé's skills section.
- **Talks and events:** the `id="conferences"` section shows all conferences as `list-row`, with a `<noscript>` line pointing to the home page.
- **Leave out:** do **not** state a count of Fedora releases.

**Contact:**
- **Heading and intro:** `h1` "Contact" and one line: "Email is the fastest way to reach me."
- **Email:** a large email link.
- **Buttons:** Résumé (PDF), GitHub, LinkedIn and X as `.btn`.
- **No form,** and no footer duplication. On this page the footer contact block becomes a plain footer: add the class `site-footer--plain` to it on this page only.

- [ ] **Step 1: Write the failing test `tests/e2e/about-contact.test.mjs`:**
  - **Layout:** both pages have no horizontal scroll at 390 and 1440, and axe is clean in both themes.
  - **Talks:** `about.html#conferences` scrolls the `#conferences` section into view, and it lists 7 rows once JS runs (the 9 entries minus the 2 hidden ones).
  - **Facts:** the about text contains "Jul 2021" and "Oct 2020", and does not match `/Fedora (releases )?\d\d\s*[-–]\s*\d\d/`.
  - **Contact links:** the contact page has `a[href="mailto:samyak.jn11@gmail.com"]` and `a[href="assets/resume/Samyak_Jain_Resume.pdf"]`, and no `form` element.
  - **Phone number:** neither page's text matches `/\+91|\b\d{10}\b/`.
- [ ] **Step 2:** Run `node --test tests/e2e/about-contact.test.mjs`. Expected: FAIL.
- [ ] **Step 3:** Implement both pages, their CSS and `about.js`.
- [ ] **Step 4:** Run the test. Expected: PASS. Then take screenshots.
- [ ] **Step 5:** Commit with the message `feat: about log and short contact page`.

---

### Task 8: Remove the old layer

**Files:**
- Delete: `assets/css/{layout,theme,animations,enhancements,opensource}.css` and `assets/js/{main,animations,utils,blog}.js`.
- Modify: any page still referencing them. After Tasks 4–7 there should be none.
- Test: `tests/unit/no-legacy.test.mjs`

- [ ] **Step 1: Write the failing test:** no `*.html` outside `release-gate/` and `docs/` references any of the deleted file names, `bootstrap` or `cdn.`. None of those files exist, and no page has an inline `<style>` block longer than 0 lines. The head's theme `<script>` is allowed.
- [ ] **Step 2:** Run it. Expected: FAIL (the files still exist).
- [ ] **Step 3:** Delete the files and fix any stragglers. Check that `release-gate/index.html` does not reference any deleted file: `grep -n 'assets/' release-gate/index.html`.
- [ ] **Step 4:** Run `npm --prefix tests test`. Expected: all PASS.
- [ ] **Step 5:** Commit with the message `chore: remove old Bootstrap-era CSS and JS`.

---

### Task 9: Site-wide verification

**Files:** Create `tests/e2e/site.test.mjs`.

- [ ] **Step 1: Write `tests/e2e/site.test.mjs`.** The pages are `index.html`, `about.html`, `blog.html`, `post.html?slug=koji-bodhi-pungi-field-guide`, `contact.html` and `portfolio.html`. Each must pass these checks at 390 and at 1440:
  - **Overflow:** `scrollWidth <= innerWidth`.
  - **Console:** no errors.
  - **Links:** every same-origin `a[href]` resolves to 200; fetch each once and dedupe.
  - **Bracketed text:** none.
  - **Hover-only:** nothing hidden by `:hover`. Checked as: no element in `main` has computed `opacity: 0` or `visibility: hidden` after load.
  - **Phone number:** no page's text matches `/\+91|\b\d{10}\b/`.
  - **Keyboard:** pressing Tab from the top focuses "Skip to content" first, and every nav link is reachable.

  Add these named tests:
  - **`e2e: home readable without JS`** (Review Focus 1)
  - **`e2e: theme follows OS and persists`** (Review Focus 4): with `colorScheme:'dark'` and empty storage, `body` is `rgb(21, 23, 26)` on the first screenshot frame. Use `page.screenshot` and sample the pixel at (5, 5). After choosing light and reloading under dark OS, it is still light.
  - The Review Focus tests owned by Tasks 5 and 6 already run in the full suite; do not duplicate them here.
- [ ] **Step 2:** Run `npm --prefix tests test`. Expected: all PASS. Fix the owning page if anything fails.
- [ ] **Step 3:** Run `npx --prefix tests lighthouse http://localhost:<port>/<page> --only-categories=accessibility --preset=desktop --quiet --chrome-flags=--headless` for each page, with the server from `tests/serve.mjs` started by a small runner. Then run it once more with the mobile preset (the default). Expected: accessibility ≥ 95 for each page.
- [ ] **Step 4:** Take final screenshots of every page at 390 and 1440 in light and dark into `/tmp/claude-1000/s/989093994792/scratchpad/shots/final/` for Samyak to review. Run a keyboard-only pass by hand on home and blog.
- [ ] **Step 5:** Commit with the message `test: site-wide checks`. Do not push or merge. Hand off with superpowers:finishing-a-development-branch.
