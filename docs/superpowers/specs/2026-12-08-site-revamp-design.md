# samyak-jn.com revamp: design

Mockups (source of truth for look): https://claude.ai/artifact/7yRN8ZBcBUsM1jCMsiZiGS
Design system: Rawhide Line (https://claude.ai/artifact/QSVbF7DAmPsbZG6zFoizjP)

## Intent
samyak-jn.com is Samyak's personal portfolio. Today every page is the same centred-heading-plus-card-grid template on Bootstrap defaults, with hover-only interactions, stale/unsourced numbers and placeholder projects. It reads as a template, not a person.

Primary readers: recruiters. Also anyone (executives to Fedora contributors) checking what he does as Fedora release engineering lead. They should land, see who he is in one screen, and be able to read his work and contact him. Must be excellent on phones.

## Goals
- Personal first: photo, plain first-person intro, work, side projects, community, life. Release engineering is a major thread, not the whole identity.
- "Simple yet technical, not sharp": paper/ink/clay palette, IBM Plex Sans + Plex Mono, hairline rules, no shadows/gradients.
- Every page works at 390px with no horizontal scroll, nothing hover-only, tap targets >= 44px, light + dark themes.
- Each page has its own shape inside one system (home = profile, blog = index list, post = reading column, about = log, contact = short).
- Real facts only.

## Non-goals
- No framework, bundler or build step. Stays vanilla HTML/CSS/JS on GitHub Pages.
- No CMS change: posts stay `data/posts/<id>.json` + `.md`, conferences stay `data/conferences/*.json`.
- Not rewriting blog post content.

## Anti-goals (fail even if it "works")
- AI-slop copy: stock taglines, vague triads, "passionate", invented specifics or numbers.
- Template look: centred everything, identical card grids, decorative animation (typing, tilt, flip, counters).
- Content hidden until JS runs (current `.reveal` opacity:0 pattern).

## Constraints
- Keep URLs: `index.html`, `about.html` (+ `#conferences`), `blog.html`, `post.html?slug=...`, `contact.html`, `release-gate/`, CNAME `samyak-jn.com`.
- Default branch `v2.0` is what Pages serves; work on a feature branch, no push without asking.
- `release-gate/` keeps its own Manifest styling (separate project page); only linked from the new home.

## Approaches considered
- A. Runbook on Rawhide Line (chosen): extends his post covers and social visuals, so site, blog and LinkedIn read as one person.
- B. Changelog (cool, mono-led): most technical, coldest for recruiters, clashes with covers.
- C. Field notes (serif editorial): most readable, reads "writer" before "engineer", three font families.
Picked by Samyak, with Fable's (design consult) and my recommendation.

## Decided
- Tokens from Rawhide Line: paper #f6f3ee / raised #fbfaf7 / ink #1e2327 / graphite #4a4f55 / rule #d9d3c9 / clay #b4532a (link text #9c4522 for AA) / clay-tint #f1e2d8 / go #2f7a4f; dark: #15171a / #1e2327 / #ece8e1 / #b9b4ab / #343a40 / #e08a5f / #3a2a22 / #6fbf8f.
- Fonts self-hosted woff2 (Plex Sans 400/600, Plex Mono 400/500), `font-display: swap`.
- Theme follows `prefers-color-scheme`, toggle stored in localStorage; `prefers-reduced-motion` honoured; transitions <= 200ms.
- Nav: name left, 5 visible links (about, work, writing, talks, contact) + theme button; on phone links sit in a second row (no hamburger).
- Home order: hero (photo + intro + See my work / Email / Résumé) → Now strip (work, writing, studying) → Selected work (Shipping Fedora, Release Gate & Trust Ledger, Android SDK tools in Debian) → Path timeline with photos (2019 Debian, 2020 GSoC, 2020–21 Nokia, 2021 Red Hat, 2022 MiniDebConf Goa, 2023 Fedora releng lead) + recognition line → Writing (3-part series with covers) → Talks list + DevConf doodle → Away from the terminal (café photo, travel list, cooking) → dark contact footer.
- Blog: search + tag filter buttons, pinned series block, posts grouped by year, no cropped cover cards.
- Post: 68ch column, series nav, readable code blocks with horizontal scroll inside the block only; cover PNGs shown uncropped.
- Data: delete the 6 placeholder `data/projects` entries; selected work is hardcoded HTML (3 items). Add conferences: Flock 2025 (mentoring), DevConf India 2026 (Fedora booth), IndiaFOSS 2026 (details TBD). Conference JSON stop pointing at profile.jpg.
- Facts from his résumé (2026): Senior Software Engineer & Fedora Release Engineering Lead, Red Hat, Jul 2021–present; Nokia Associate SWE Oct 2020–Jun 2021; GSoC Debian Jun–Sep 2020; MBA NMIMS 2025–2027; two Red Hat Impact Awards, Nokia Excellence Award, Outreachy mentor, CKAD, CSPO. Email samyak.jn11@gmail.com.
- Photos: resized copies of existing assets/images (Samyak-1, samyak-jain, goa_minidebconf, gsoc_mentors, android-tools-bof, doodledevconfin) with alt text; `loading="lazy"` below the fold, explicit width/height.

## Answered after review
- Résumé: ship the phone-free copy (redacted, verified no number in text/links) at `assets/resume/Samyak_Jain_Resume.pdf`; source is /tmp/claude-1000/s/989093994792/scratchpad/resume-out/Samyak_Jain_Resume.pdf. Hero, contact page and footer link to it. (Samyak decided.)
- Socials: GitHub github.com/samyak-jn, LinkedIn linkedin.com/in/samyak-jn, X x.com/jnsamyak (handle already in current footer).
- Photos: hero = Samyak-1.jpeg, café = samyak-jain.jpg; travel list and cooking from Samyak (Thailand, Vietnam, Nepal, Prague, Budapest, Vienna, Germany; vegetarian, chole bhature, paneer).
- Nokia wording comes from his résumé ("Orchestrated the development of the SCM Processor, a key 5G data analysis tool").

## My calls (minor, builder may follow)
- Series: add optional `series` (string) and `part` (int) fields to post JSON for posts 15–17; additive, old posts unaffected. Reading time computed from the markdown (~220 wpm), not stored.
- Talks: home and About read `data/conferences/*.json`, newest first; home shows the latest 5. A row whose title is unknown shows event + role only (e.g. "DevConf India · Fedora booth"); never a bracketed placeholder on the live site. Add entries: Flock 2025 (mentoring talk), DevConf India 2026 (Fedora booth), IndiaFOSS 2026 (role TBD). Existing entries, including MiniDebConf Goa, stay.
- `portfolio.html`: replace with a tiny page that links/meta-refreshes to `index.html#work`; delete `data/projects/` and its loader code.
- About page: carry over the current about.html facts, rewritten plainly from the résumé (roles, dates, education, certifications, awards, skills as a plain list); layout follows the home timeline idiom.

## Open (Samyak)
- Flock 2025 talk title; IndiaFOSS 2026 role/title; DevConf India 2026 talk (if any). Not blocking: rows render without them.

## Left to the builder
- CSS file split (suggest: tokens.css, base.css, components.css, one small per-page file), JS module layout, exact breakpoints, how the About page's log is laid out (follow the home timeline idiom), Contact page content (email, socials, résumé, short line; no form unless one exists today).
- Verification: each page at 390 and 1440, both themes, `scrollWidth <= innerWidth`, keyboard-only pass, Lighthouse a11y >= 95.
