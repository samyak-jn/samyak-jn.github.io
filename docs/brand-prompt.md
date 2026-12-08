I'm Samyak Jain (samyak-jn.com). I've just restyled my website and want my scheduled LinkedIn/X posts and my brand-assets GitHub repo to match it. Please update them to this design system. Ask me before publishing, rescheduling or pushing anything, and don't invent facts about me: use only what's already in the posts and assets.

## The decision and why
The old look (warm cream background, orange/terracotta accent, ALL-CAPS monospace labels, text joined with "·", "→" after links) read as generic AI-made design. It's replaced with a **monochrome** system: pure white and near-black, no accent colour at all. **The only colour comes from real photos.** It should feel simple and technical, not flashy.

## Colours
Light: background #ffffff, surface #f2f2f2, text #111111, muted text #555555, lines/borders #dddddd.
Dark: background #101010, surface #1b1b1b, text #f0f0f0, muted text #b0b0b0, lines/borders #2e2e2e.
- No accent colour, no gradients, no shadows, no glows.
- Emphasis comes from weight, size and a solid black (or white) block, never from colour.
- Highlights in diagrams: invert the box (black fill, white text) instead of tinting it orange.

## Type
- IBM Plex Sans: everything, at 400 (regular) and 600 (semibold) only. Headings are semibold, sentence case.
- IBM Plex Mono: only for real code, commands and package names (e.g. `koji`, `fedpkg`), never for labels, dates or decoration.
- Numbers and dates in Plex Sans with tabular figures.
- Sentence case everywhere. No ALL-CAPS labels, no letter-spaced eyebrow text above headings.

## Shapes and layout
- Square corners, 1px hairline borders in the line colour, generous white space, left-aligned text.
- Photos are shown in full colour; everything around them stays black/white/grey.

## Writing style
- Plain first person, short sentences, specific facts. No "passionate", no hype, no vague three-word lists.
- Don't join items with "·" or "|"; use commas, a colon or a new line ("FOSDEM 2024" on one line, the talk title below).
- No "→" or "←" arrows in text or link labels. No emoji as icons.
- Dates like "2023–present", "Dec 9, 2026".

## What to update
1. Scheduled LinkedIn/X posts: restyle any images/cards to this system and rewrite captions to the writing style above without changing their facts, dates or links. Show me a before/after for each before changing the schedule.
2. brand-assets repo on GitHub: replace the cream/orange palette with the colours above, update templates and diagram styles (e.g. the "How Fedora ships" series covers, which still use a cream background with orange highlights), and update any README/style notes. Work on a branch, show me the diff, and don't push or merge without my OK.
3. Commit messages and PR descriptions: no "Co-Authored-By: Claude" or "Generated with Claude" lines.
