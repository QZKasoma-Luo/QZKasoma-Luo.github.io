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
- No analytics, cookies, or tracking pixels. Nothing loads from another site by itself: a
  project video comes from YouTube (youtube-nocookie.com) only after its play button is pressed.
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
npm run test:intro            # the opening and the hangar's arrival, in all three browsers
npm run test:locale           # language switch keeps the reading position
npm run test:blog             # blog category filters and keyword search
npm run test:explore          # the Explore pages; BROWSER=webkit or firefox for the others
npm run test:music            # the countdown music and its key, in all three browsers, silently
npm run test:nav              # pages change in place: one document, music, theme, nothing left running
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
  music: click      # the first click of a visit starts the music; or key: only its key does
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

Screenshots, a place on the home page, and a video are optional:

```md
shots:                 # shown in this order; pictures from `npm run shots`
  - name: glide
    alt: "What the picture shows, for screen readers."
    caption: "One line under it."
home:                  # leads the home page: a wide strip, then up to three small ones
  shots: [rim, bell, wingrest, sketchbook]
  at: "50% 46%"        # where the strip is cut (CSS object-position)
video:
  youtube: AbCdEfGhIjK # the 11-character id from the link
  title: "Gameplay, build 14"
  cover: cliff         # optional: the shot shown before it plays; the gallery leaves it out
```

`npm run shots` crops the source screenshots listed in `scripts/project-shots.mjs` to 16:9
and writes `public/images/projects/<project>/<name>.{avif,webp}` (1280 × 720) and
`<name>-s.{avif,webp}` (640 × 360). The originals stay where they are.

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
  components/        Header, Footer, Hero, Pass, Poster, Shots (screenshots and their viewer), Video,
                     Dial, Explore, Opening animation
  opening/           the hangar's arrival (arrival.ts, landing.ts), and where the cameras of it and of the
                     opening put the engines, lights and windows (npm run opening, npm run arrival)
  scene/             hero model, WebGL2 renderer, camera stations
  explore/           the twelve live pages under /explore/: shared kit, one folder for each page
  posters/           project posters, drawn at build time
  content/           Markdown entries (projects, research, experience, blog, pages)
  data/              site.yaml (site-wide details), resume.yaml (degrees, skills, certificates)
  i18n/cache/        committed zh/ja/ko translation cache
  layouts/           BaseLayout, with the router that changes pages in place
  lib/content.ts     draft/verified filtering
  lib/page.ts        onPage: what a page starts, on every visit, stopped when it is left
  pages/             home, explore, projects, research, blog, feed, RSS, 404
  styles/global.css  tokens, header, buttons, typography, prose
scripts/             i18n builder, artwork and font scripts, QA, link/privacy scans
public/              fonts, stills of the hero and the Explore pages, project screenshots (images/projects/),
                     share card, pig avatar, favicons, robots.txt, résumé PDF
docs/                tech notes, fact sheet, design directions
design/              design prototypes (not shipped)
PROJECT-GUIDE.md     architecture + change recipes for future sessions
```

## The look

Paper white, graphite, and signal yellow; very wide headings; contour lines and halftone. The
hero is a small 3D model of a coast with a sensor network under it, after the IoUT paper.
Across the water stands Zhuhai, where the production dashboard was built. A still is shown
first and a live view takes over at the same second on wide screens with a GPU.

`/explore/` leads to twelve live pages: a 2024 Mazda3 sedan in a spaceship that has the résumé in
its cabins (its doors, hood and trunk open), the UVic campus as a turntable, the two coasts at one scale, the Hong
Kong–Zhuhai–Macao Bridge, six machines to take apart, a sensor network under attack, a production
line, k-nearest neighbours on the graphics chip, eight posters, a viewfinder for most of these,
a teleprinter that prints blog titles, the résumé, and whatever is typed, and Earth Online: a
globe with the places explored so far and the routes between them. They use the same
approach as the hero, without a 3D library. Each page says below its stage what is measured and
what is made up, and shows the part of the résumé it belongs to.

```bash
npm run scene           # hero and Zhuhai stills, contour chart, after any change in src/scene/
npm run explore         # stills and prints of the Explore pages; -- campus for one of them
npm run explore:dots    # the dots on /explore/, after the look of a model changed
npm run explore:data    # cuts the public data again: maps, heights, telegraph numbers (-- --fetch gets the raw files)
npm run og              # share card, from the served build on 127.0.0.1:4322
npm run fonts           # CJK heading fonts, after new titles or posts
npm run music           # the countdown music, after a change in scripts/music/; needs ffmpeg
npm run opening         # the ship of the opening, after a change in scripts/explore/ship.ts
npm run arrival         # the ship and the earth of the hangar's arrival, after a change in ship.ts
```

All of them write into `public/` or `src/explore/` and are committed; CI does not run them. The
details are in [docs/TECH.md](docs/TECH.md), section 5. Fonts, map data, and the design
reference are credited in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Countdown music

One minute of music that counts down to every full minute, in the manner of the countdowns before
the news on television. It is on by default: the first click of a visit starts it, and on a first
visit that is the click that starts the opening. The note in the header turns it off, for good. The
place in the music is the second on the clock, and the hit comes at :00. Pages change in place, so
it plays on over every link.

- An own piece: `scripts/music/` holds the score and the instruments, and `npm run music` plays
  them into `public/music/countdown.mp3` (1.2 MB). No samples, and nothing of the BBC's music.
- Nothing is heard before the first click: no browser lets a page make a sound before one, and a
  key press does not start it for who has not asked, who may use a screen reader. The file is
  loaded while the opening waits, so the music comes with the click that starts it; otherwise only
  after the first click. The choice is kept, also when it is off.
- A page nobody looks at is quiet. After a refresh, browsers may want a click before it goes on.
- `music` in `src/data/site.yaml` decides what starts it: `click` (now), or `key` for its key only.

## Opening animation

`src/components/Opening.astro` — a ship cruises through space towards a point of light and waits:
*Click to start*, or *Tap to start* on a touch screen. A click, a tap, a key, or the wheel starts a
countdown on the beat of the music: 3, 2, 1, the engines open a pair at a time, and on the fourth
beat the ship goes. It pulls away slowly, then ever faster, the stars stretch into lines as it
nears the speed of light, and the page comes through the flash, about 5 s after the click. The owner's name is not in it, since the front page shows it large right
afterwards. The mood is that of the title screen of *Honkai: Star Rail*, and the ship is our own
design in the mood of the big ships of *Arknights: Endfield*; nothing of either game is in it.

- shows once in a visit (a tab, while it is open): not again on a refresh or after a link;
- the click that starts it starts the music, unless the visitor turned the music off before;
- never on `prefers-reduced-motion: reduce`, nor without scripts;
- Escape skips it; keys and the wheel do not scroll the page under it, and the tap that starts it
  does not press what is behind it;
- overlay only, content loads underneath; no layout shift;
- the ship is a model in `scripts/explore/ship.ts`, drawn once by `npm run opening`; visitors get
  two pictures of it, so its detail costs nothing on the page;
- no copied code/assets and no DeepSeek whale.

`?intro=off` is a QA-only bypass used by the screenshot scripts.

### Hangar arrival

`src/opening/arrival.ts` — the hangar (`/explore/hangar/`) has an arrival of its own, once in a
visit too: light gathers ahead, the same ship drops out of warp on a beat of the music in front of
the earth and glides to a stop, the windows of the hall in its bow light up pane by pane, and the
camera rushes in through them; the hangar comes through their light, about 5 s after the start.

- coming by a link of the site it starts by itself (`landing.ts` fetches its pictures as the link
  is followed); a press or Escape cuts it short, and that press does not reach the page;
- a visit that starts at the hangar waits for a click, like the opening, and that click starts the
  music; that visit has no opening after it;
- the same rules as the opening otherwise: never on reduced motion or without scripts, no layout
  shift, `?intro=off` leaves it out;
- `npm run arrival` draws the ship from ahead and the top of the earth, from NASA's Blue Marble, for
  a wide and a tall screen (`public/arrival/`, 30–150 KB a picture), and writes where the ship's
  lights and each pane of the hall are to `src/opening/arrival.json`.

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
- Liuxi: The Wind Cloister (a game) is labelled **in progress**. Its page says plainly that
  Claude Code agents write the code while I direct and playtest, which generative models made
  some of the music, the Japanese voices and the motion, and that there is no public download.
- Do not copy the “Gathered reporting requirements…” résumé sentence; rewrite it accurately.
- No phone, email, street address, date of birth, student number, passport, or visa details.
- Contact = GitHub + LinkedIn only.
- No Google Analytics or any third-party tracking. No cookies. A project video loads from
  youtube-nocookie.com only when its play button is pressed.

## Checks

```bash
npm run check          # Astro + TypeScript + content schemas
npm run build
npm run test:intro     # waits / click, key, wheel / Escape / once a visit / reduced motion; the arrival too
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
