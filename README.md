# qzkasoma-luo.github.io

Personal site for **Qingze Luo** — a graduate student in Electrical and Computer Engineering
at the University of Victoria, with a BSc in Computer Science, looking for co-op work
starting January 2027 across security, privacy, IT audit, and software development/testing.

Live site: <https://qzkasoma-luo.github.io>

> **New session?** Read [PROJECT-GUIDE.md](PROJECT-GUIDE.md) first for the architecture and
> the recipes for adding or changing content.

> **Status:** live at <https://qzkasoma-luo.github.io>. The visual system is “field terminal”
> (December 2026), which replaced the earlier paper-and-glass design. Experience, research, and
> project content follow the résumé. The four 2023 course notes are published with a “Course
> notes” label, alongside a life post. The full site is available in English, Simplified
> Chinese, Japanese, and Korean. Current QA figures are in
> [PROJECT-GUIDE.md](PROJECT-GUIDE.md), section 8.

## Stack

- [Astro 7](https://astro.build) — static output, no client framework.
- Markdown + YAML content collections.
- Hand-written CSS with design tokens; self-hosted WOFF2 fonts.
- No analytics, cookies, third-party embeds, or tracking pixels.
- Playwright for cross-browser screenshots; Lighthouse for performance, accessibility, and SEO checks.
- GitHub Actions → GitHub Pages.

## Run it

```bash
cd ~/projects/qz-homepage
npm install
npm run dev        # http://localhost:4321
npm run build      # static output in dist/
npm run preview    # preview dist/
npm run check      # Astro + TypeScript + content schema check
```

Node 24 is used in CI (`.nvmrc`). Astro 7 needs Node ≥ 22.23.4.

## Languages

The site is generated in four static locales:

- English: `/`
- Simplified Chinese: `/zh/`
- Japanese: `/ja/`
- Korean: `/ko/`

The language switcher shows each language in its own name (English / 中文 / 日本語 / 한국어)
with a flat inline-SVG flag, keeps the current page **and the reading position**: the four
locales are separate static documents, so `LocaleScroll` restores the section and offset
after the switch instead of jumping back to the top. Localized RSS feeds are at
`/zh/rss.xml`, `/ja/rss.xml`, and `/ko/rss.xml`.

Translations are **build-time**, not a Google widget or a runtime API. After
`npm run build`, the translation pass reads the English HTML, translates the visible text
with DeepSeek using a fixed glossary and tone guide, caches every string, and writes the
`/zh/`, `/ja/`, and `/ko/` pages. The cache is committed so CI can rebuild without an API key.

```bash
npm run i18n           # translate missing strings (local only; needs DEEPSEEK_API_KEY)
npm run i18n:offline   # rebuild locales from the committed cache (used by CI)
```

After editing English content, run `npm run i18n`, check the affected localized pages, and
commit `src/i18n/cache/*.json`. Do not edit generated `dist/` files by hand.

## Quality checks

Serve `dist/` on `http://127.0.0.1:4322/`, then run:

```bash
npm run check
npm run build
npm run i18n:offline
npm run test:intro            # the opening animation, in all three browsers
npm run test:locale           # language switch keeps the reading position
npm run test:blog             # blog category filters and keyword search
npm run test:explore          # the Explore pages; BROWSER=webkit or firefox for the others
npm run test:music            # the countdown music and its key, in all three browsers, silently
npm run qa:browsers       # Chromium, WebKit, Firefox screenshots
npm run qa:pages          # key pages in all three browsers
npm run check:links
npm run check:private
npm run fonts:check       # CJK heading characters missing from the cut fonts
node scripts/axe.mjs      # WCAG A/AA in light and dark
```

Lighthouse is run separately for the English, Chinese, Japanese, and Korean homepages and the
Explore pages (desktop and mobile), and for the research, projects, blog, and feed pages
(mobile). Results are summarised in `docs/media/qa/lighthouse.json`.

## Update content (the normal workflow)

### Site-wide details

Edit `src/data/site.yaml`:

```yaml
site:
  name: Qingze Luo
  availability: Open to co-op · January 2027
  tagline: ...
  focus: [Security, Privacy, IT audit, Software development & testing]
  socials:
    github: https://github.com/QZKasoma-Luo
    linkedin: https://www.linkedin.com/in/qingze/
  resume: /Qingze_Luo_Resume.pdf
  music: key        # or click: the first click on a page starts the music
```

### Add a project

Create one Markdown file in `src/content/projects/`, for example
`src/content/projects/my-project.md`:

```md
---
title: "Project title"
summary: "One clear sentence for the card and meta description."
year: 2026
kind: group            # research | group | independent | coursework
status: completed      # completed | in-progress
role: "What I personally did"        # optional
team: "Who else worked on it"        # optional
tags: [Python, CUDA]
links:
  repo: https://github.com/QZKasoma-Luo/...
  demo: https://...
deployed: false        # only true if it really is publicly deployed
featured: true
order: 4
draft: false
verified: true         # only after checking the public résumé
---

A few paragraphs. The page is generated automatically.
```

- `kind: group` renders a **Group project** label and a notice. Do not remove it for
  shared work.
- `deployed: false` + `kind: independent` renders **Internal prototype — not deployed**.
- `verified: false` keeps the entry out of production builds. This is deliberate.
- Links are optional; remove ones that do not exist.

### Add a paper / research item

Create `src/content/research/<slug>.md`:

```md
---
title: "Paper title"
summary: "One sentence."
year: 2026
authors: ["Qingze Luo", "..."]
venue: "Venue or preprint server"   # only if confirmed
status: under-review                # published | under-review | preprint | in-progress
tags: [Differential privacy]
links:
  paper: https://...
  doi: https://...
  repo: https://...
featured: true
order: 1
draft: false
verified: true
---
```

Do not set `status: published` or fill in a venue/author order until the owner has confirmed
it against the paper or the résumé.

### Add an experience entry

Create `src/content/experience/<slug>.md`:

```md
---
role: Engineering Technician
org: Flex (Flextronics)
location: Zhuhai, Guangdong, China
start: Jan 2023
end: Jul 2023
current: false
summary: "One line."
bullets:
  - "What I did, in plain language."
order: 1
draft: false
verified: true
---
```

### Add a blog post

Create `src/content/blog/<slug>.md`:

```md
---
title: "Post title"
description: "One sentence for the list and RSS."
date: 2026-11-20
tags: [Privacy, Notes]
category: life        # life | course | project
draft: false
---

Markdown body.
```

`category` labels the post in the list and drives the filters on `/blog/`:

- `life` — personal life sharing
- `course` — course notes
- `project` — notes from building projects

The four 2023 course notes are published with `category: course`.

### Add images to a blog post

Put images under `public/images/blog/<slug>/` and reference them from Markdown. A bare
image is fine; use a figure when it needs a caption:

```html
<figure class="post-figure">
  <img src="/images/blog/<slug>/photo.jpg" alt="Describe the image" loading="lazy" />
  <figcaption>A short caption.</figcaption>
</figure>
```

Image paths are not language-prefixed. The build-time pass translates `alt` and
`figcaption`, and `npm run check:links` checks that every `img[src]` resolves.

### Résumé PDF

The public PDF is `public/Qingze_Luo_Resume.pdf`, and `site.resume` points to
`/Qingze_Luo_Resume.pdf`. Replace both when the owner publishes a new PDF.

## Draft vs. verified content

Every content entry has `draft` and `verified` flags:

- `verified: false` → hidden from `npm run build` (production), visible in `npm run dev`.
- `verified: true` + `draft: false` → included in production.
- For local visual QA of unfinished content: `INCLUDE_DRAFTS=1 npm run build`.
  Never set that flag in the deploy workflow.

This exists so an unchecked bullet, date, or number cannot accidentally ship.

## Project layout

```
src/
  components/        Header, Footer, Hero, Pass, Poster, Dial, Explore, Opening animation
  opening/           the map behind the opening animation, worked out at build time
  scene/             hero model, WebGL2 renderer, camera stations
  explore/           the eleven live pages under /explore/: shared kit, one folder for each page
  posters/           project posters, drawn at build time
  content/           Markdown entries (projects, research, experience, blog, pages)
  data/              site.yaml (site-wide details), resume.yaml (degrees, skills, certificates)
  i18n/cache/        committed zh/ja/ko translation cache
  layouts/           BaseLayout
  lib/content.ts     draft/verified filtering
  pages/             home, explore, projects, research, blog, feed, RSS, 404
  styles/global.css  tokens, header, buttons, typography, prose
scripts/             i18n builder, artwork and font scripts, QA, link/privacy scans
public/              fonts, stills of the hero and the Explore pages, share card, pig avatar, favicons, robots.txt, résumé PDF
docs/                tech notes, fact sheet, design directions
design/              design prototypes (not shipped)
PROJECT-GUIDE.md     architecture + change recipes for future sessions
```

## The look

Paper white, graphite, and signal yellow; very wide headings; contour lines and halftone. The
hero is a small 3D model of a coast with a sensor network under it, after the IoUT paper.
Across the water stands Zhuhai, where the production dashboard was built. A still is shown
first and a live view takes over at the same second on wide screens with a GPU.

`/explore/` leads to eleven live pages: a 2024 Mazda3 sedan in a spaceship that has the résumé in
its cabins, the UVic campus as a turntable, the two coasts at one scale, the Hong
Kong–Zhuhai–Macao Bridge, six machines to take apart, a sensor network under attack, a production
line, k-nearest neighbours on the graphics chip, eight posters, a viewfinder for most of these,
and a teleprinter that prints blog titles, the résumé, and whatever is typed. They use the same
approach as the hero, without a 3D library. Each page says below its stage what is measured and
what is made up, and shows the part of the résumé it belongs to.

```bash
npm run scene           # hero and Zhuhai stills, contour chart, after any change in src/scene/
npm run explore         # stills and prints of the Explore pages; -- campus for one of them
npm run explore:dots    # the dots on /explore/, after the look of a model changed
npm run explore:data    # cuts the public data again: maps, heights, telegraph numbers (-- --fetch gets the raw files)
npm run og              # share card, from the served build on 127.0.0.1:4322
npm run fonts           # CJK heading fonts, after new titles or posts, and the letters of the opening
npm run music           # the countdown music, after a change in scripts/music/; needs ffmpeg
```

All of them write into `public/` or `src/explore/` and are committed; CI does not run them. The
details are in [docs/TECH.md](docs/TECH.md), section 5. Fonts, map data, and the design
reference are credited in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Countdown music

The note in the header starts one minute of music that counts down to every full minute, in the
manner of the countdowns before the news on television. The place in the music is the second on
the clock, so it goes on where it should be on the next page, and the hit comes at :00.

- An own piece: `scripts/music/` holds the score and the instruments, and `npm run music` plays
  them into `public/music/countdown.mp3` (1.2 MB). No samples, and nothing of the BBC's music.
- Nothing is loaded or heard before somebody asks for it. The choice is kept, also when it is off.
- A page nobody looks at is quiet. Browsers may want a click on the next page before it goes on.
- `music` in `src/data/site.yaml` decides what starts it: `key`, or `click` for the first click
  anywhere on a page. No browser lets a page make a sound before that.

## Opening animation

`src/components/Opening.astro` — two seconds across the Pacific. A yellow line runs along the
great circle from Zhuhai to Victoria while a counter reads the kilometres behind it, the name of one
city gives way to the other, and a hatch opens onto the page. The owner's name is not in it, since the
front page shows it large right afterwards. The mood is that of *Arknights: Endfield*; nothing of the
game is in it.

- plays on a fresh entry and on refresh; internal page navigation skips it once;
- never on `prefers-reduced-motion: reduce`, nor without scripts;
- click or any key skips, and a tap that skips does not press what is behind it;
- overlay only, content loads underneath; no layout shift;
- no copied code/assets and no DeepSeek whale.

`?intro=off` is a QA-only bypass used by the screenshot scripts.

## Deploy

The workflow is `.github/workflows/deploy.yml`. It builds on pushes to `main` and publishes
`dist/` through GitHub Pages.

Pages Source is **GitHub Actions** (set 2026-11-15). The legacy Jekyll builder should not
run; do not add `.nojekyll` to work around it.

Write access uses the dedicated deploy key (`github-qz-homepage` SSH alias). Never commit the
private key.

## Accuracy and privacy rules

- No invented roles, dates, numbers, results, or publication claims.
- Group work is labelled **Group project**; the CUDA k-NN project is one.
- The Neo4j security-incident lab is not presented as original work; it is omitted or
  labelled “course lab” only after confirmation.
- The Flex changeover dashboard is labelled **independent, internal prototype, not deployed**.
- The RAG demo is labelled **in progress**.
- The pigy Android app is labelled **in progress**, with its milestone status, private-repo
  status, and no public-build claim stated explicitly.
- Do not copy the “Gathered reporting requirements…” résumé sentence; rewrite it accurately.
- No phone, email, street address, date of birth, student number, passport, or visa details.
- Contact = GitHub + LinkedIn only.
- No Google Analytics or any third-party tracking. No cookies.

## Checks

```bash
npm run check          # Astro + TypeScript + content schemas
npm run build
npm run test:intro     # plays / two seconds / skip / refresh / reduced motion
npm run check:links    # needs a running preview server
npm run check:private  # scans src, public, and dist
npm run qa:browsers    # Chromium, WebKit, Firefox screenshots into docs/media/qa
npx lighthouse http://127.0.0.1:4322/ --preset=desktop
npx lighthouse http://127.0.0.1:4322/
```

For a QA build that includes unverified draft entries:

```bash
INCLUDE_DRAFTS=1 npm run build
npm run preview -- --host 127.0.0.1 --port 4322
```

The current baseline is in [PROJECT-GUIDE.md](PROJECT-GUIDE.md), section 8. Screenshots, the
three-browser check, and the Lighthouse summary live under `docs/media/qa/`.
