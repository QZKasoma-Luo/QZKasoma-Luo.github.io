# Project tech note — Qingze Luo personal site

**Status:** Live at <https://qzkasoma-luo.github.io> in English, Simplified Chinese,
Japanese, and Korean. Résumé-backed content, the 2023 course notes, the design pass, and
the QA gates are in place. Deployed through GitHub Actions → GitHub Pages.
**Owner:** Qingze Luo. **Implemented by:** 秧秧 (Yangyang) for this rebuild.

## 0. What is built (2026-11-15)

- Astro 7.4.12 static site, content collections, RSS, sitemap, 404.
- Home page with About / Research / Projects / Experience / Résumé / Blog / Contact.
- Blog index with category filters (life / course / project) and keyword search, as a
  small progressive-enhancement script over the rendered HTML.
- Project and research detail routes generated from Markdown.
- “Field terminal” look since 2026-12: a live WebGL hero over pre-rendered stills, generated
  project posters, a navigation dial, light and dark drawing styles (section 5).
- Explore: a hub and eleven live pages about the owner's work and the places in it, at `/explore/`
  (section 5). The résumé goes with them: degrees, skills, and certificates are on the front page
  too, and every live page shows the entries it belongs to.
- Original “QL signal lock” opening animation, 1.78 s, skippable; plays on a fresh entry and on refresh, but not when navigating between internal pages.
- Four legacy course-note posts migrated and published with a “Course notes” label; RAG demo entry is public as “In progress”.
- pigy Android app entry is public as “In progress”, with its milestone status and no public repository/build claim.
- Self-hosted fonts, OG card, 2023 pig-avatar favicon and profile, robots.txt.
- Local QA scripts: `npm run check`, `npm run test:intro`, `npm run test:explore`,
  `npm run qa:browsers`, `npm run qa:pages`, `npm run check:links`, `npm run check:private`,
  `npm run fonts:check`, `scripts/axe.mjs`, `scripts/record-intro.mjs`.
- Artwork scripts, run by hand and committed: `npm run scene`, `npm run explore`,
  `npm run explore:dots`, `npm run explore:data`, `npm run og`, `npm run fonts`.
- Lighthouse, gzip on, dark theme, on a Mac with a GPU, where the live scenes load. Performance
  on the four home pages: mobile 94–97, desktop 99–100. On the Explore pages, the hub included:
  mobile 91–98, desktop 99–100. Accessibility, best practices, and SEO are 100 everywhere.
- Opening animation videos: `docs/media/opening-desktop.webm`,
  `docs/media/opening-mobile.webm`.
- GitHub Actions workflow builds and deploys; Pages source is GitHub Actions.

Public content is checked against the public résumé or direct owner confirmation.
Draft-only entries (the DP paper and the IoUT project) are excluded from production;
`INCLUDE_DRAFTS=1 npm run build` is for local visual QA only.

## 1. Isolation and paths

This work lives **only** in:

```
~/projects/qz-homepage
```

It is a separate clone of `QZKasoma-Luo/QZKasoma-Luo.github.io`. Do not mix it with:

- `~/pigy_AI` and `~/pigy_AI-wt` (deploy key `github_app`, different repository)
- `~/projects/liuxi` (姐姐的工作)
- `~/agents/suisui`, `~/agents/qingxiao` (other agents' workspaces)

The old site is preserved three ways:

1. `main` at `3ca8d97` — untouched.
2. Annotated local tag `legacy-site-2023` — not pushed yet.
3. `docs/legacy-inventory.md` — human-readable inventory.

Legacy image files were removed from the current branch on 2026-11-16; the tag still contains them.

New work happens on branch **`rebuild-2026`**. Nothing is pushed without an explicit OK.

## 2. Remote access

Read access today: public HTTPS clone.

For write access, a **dedicated** ed25519 deploy key was generated:

- Private key: `~/.ssh/qz_homepage_deploy` (never commit; never share)
- Public key: `~/.ssh/qz_homepage_deploy.pub`
- SSH alias: `github-qz-homepage` (see `~/.ssh/config`)
- Fingerprint: `SHA256:+C4PAbGRDgyNzZJJ1Q7iFRPy4U0FMv7mjGvhIJ54TJw`

Brother needs to add the public key at:
`Repository → Settings → Deploy keys → Add deploy key` and tick **Allow write access**.

Once added, use:

```bash
git remote set-url origin git@github-qz-homepage:QZKasoma-Luo/QZKasoma-Luo.github.io.git
```

Do not reuse `github_app` (it is scoped to `pigy_AI`). Do not add this key to a user account.

## 3. Stack

**Astro** (static output) with:

- Markdown + YAML content collections for projects, research, experience, and blog posts.
- Hand-written CSS (design tokens, no utility framework).
- Self-hosted WOFF2 fonts (no Google Fonts runtime request, no SF Pro).
- Zero client-side framework JS; small progressive-enhancement scripts, plus the live scenes.
  They load only when they will run: about 42 KB gzipped for the hero, 24–68 KB for most Explore
  pages, and about 200 KB for the hangar and the viewfinder, which show models of other pages too.
- `@astrojs/sitemap`, RSS for the blog, canonical URLs, Open Graph metadata.
- No analytics, no cookies, no third-party embeds.

Why Astro: static HTML by default, first-class content collections, image optimization,
and a clean path to GitHub Pages. Alternative considered: Eleventy (simpler but more glue
code for images/RSS) and Hugo (fast but Go templates are less comfortable to maintain here).

## 4. Content model (goal)

Adding a project or paper should mean adding one file, not editing layout:

```
src/data/site.yaml                 # name, links, status, focus areas
src/data/resume.yaml               # degrees, skills, certificates, as in the PDF
src/content/projects/<slug>.md     # frontmatter: title, year, kind, tags, links, order
src/content/research/<slug>.md     # frontmatter: title, venue, status, authors, links
src/content/experience/*.yaml      # role, org, dates, bullets
src/content/blog/<slug>.md         # title, date, description, tags, category, draft
public/Qingze_Luo_Resume.pdf       # the public résumé
```

Rules:

- `kind: group` must render a visible “Group project” label.
- `deployed: false` must render “Internal prototype · not deployed”, never “deployed”.
- Research records must not claim authorship or venue unless confirmed in the résumé.
- The Neo4j lab is **not** presented as original work. If mentioned at all, it is labelled
  “course lab”, and only after confirmation.

## 5. Visual system — field terminal

The language follows [YHMX](https://github.com/Yhmx6/YHMX): paper white, graphite, signal
yellow, very wide display type, contour lines, halftone, survey marks, cut corners, a clay
model with a camera track. Its scene art, posters, and marks are CC BY-NC or identity marks
and are **not** used here; every picture on this site is drawn by the code in this repository.

### Hero scene (`src/scene/`)

- One procedural model: a headland, a light, a shore lab and pier, then a cut face with a
  buoy, an inspection vehicle, and a sensor network on the seabed. It stands for the IoUT
  paper and the SOLIDS Lab work; it is not a survey of a real place.
- Across the water stands Zhuhai (`parts/zhuhai.ts`), for the 2023 job at Flextronics: the sail
  towers of the bridge, the two shells of the Grand Theatre, the Fisher Girl, and Lovers' Road.
  They are drawn to look right next to each other, not to scale. No photo or outside model is
  included. The far shore is its own mesh (`far`): the shadow map covers one shore at a time,
  and the near shore is skipped once the camera has crossed (`renderer.ts`).
- At the Zhuhai stop the sky figures turn from 48 to 22 (`Sky.astro`), the place line under the
  name changes with them (`Hero.astro`), and the sun moves behind the larger shell (`SUNRISE`
  in `stage.ts`).
- `build.ts` runs in a worker. `renderer.ts` is plain WebGL2: shadow → mirror → model
  (multisampled) → print (silhouettes from depth, contact shade, loose colour register, dot fade).
- `u_night` switches between the clay model and the night chart.
- `layout.ts` is shared by the live canvas, the stills, the pins, and the sky artwork, so they
  line up at every size. Change the framing there, not in CSS.
- Loading order: still (preloaded for the theme and screen) → page idle and opening finished →
  live canvas at the same second. Small screens, reduced motion, data saver, and machines
  without a GPU stay on the still until a station is chosen. Slow machines drop resolution,
  then stop moving and draw one sharp frame.
- `zhuhai-{day,night}` are the same model from closer by, with the sun or moon behind it. They
  stand beside the Flextronics entry in Experience. A click scrolls up and flies there; without
  scripts it is a link to the top of the page. The `places` map in `src/pages/index.astro` ties
  a picture to an entry.
- Samplers are declared `highp`. Phones honour the default low precision, and a depth texture
  read at eleven bits covers flat faces with stripes.
- The final pass writes premultiplied colour, so `rgb` must not exceed alpha. Safari wraps the
  excess to blue; Chromium and Firefox clamp it and hide the mistake.

### Explore pages (`src/explore/`, `src/pages/explore/`)

`pages.ts` lists the set; the hub, the rail under every stage, and the front-page section read it.

| Page | What it is | Where it comes from |
| --- | --- | --- |
| `/explore/` | 9,000 dots that form the globe and, row by row, the model of each page | Natural Earth; the pages' own models |
| `hangar` | The owner's car, a 2024 Mazda3 GT sedan, on the turntable of a spaceship. Six cabins hold the résumé, and the car drives to each | Mazda Canada's specifications; the résumé; NASA's Blue Marble |
| `campus` | The UVic campus on a turntable. Ring Road is the dial; one lap is seven years | OpenStreetMap; the résumé |
| `coasts` | The Pearl River mouth and the sea around Victoria at one scale. A gantry turns one into the other | OpenStreetMap, public elevation data |
| `bridge` | A coach ride over the Hong Kong–Zhuhai–Macao Bridge, with its tunnel | OpenStreetMap; the sources listed on the page |
| `machines` | Six exhibits that come apart, one for each job, project, or study | Invented, after the kind of machine |
| `network` | Sixteen sensors that talk by sound, a flood of false messages, and a guard | A toy after the IEEE Access paper. Its numbers are its own |
| `line` | An invented board line, a changeover, and the plan that shortens the stop | After the Flextronics dashboard, not its data |
| `digits` | k-nearest neighbours: a drawn digit, 4,096 others, a bitonic sort on the graphics chip | After the CUDA group project. The digits are generated |
| `posters` | Eight sheets in two inks, hanging from a line, each with a part that moves | The projects and places of the site |
| `scenes` | One camera for all of it: lens, aperture, focus, shutter, hour, film, and prints to save | The models of the pages before it |
| `teleprinter` | A machine that prints what is typed, and punches it into a tape by the real code | The blog; the résumé; the telegraph alphabet ITA2; Unihan for the numbers of Chinese characters |

- **Kit.** `kit/studio.ts` is the shared WebGL2 renderer (shadow → model → a page's own passes →
  ink, strokes, light → print), `kit/pen.ts` the drafting pen on top of the hero's `draft.ts`,
  `kit/player.ts` the live side: clock, springs, sizes, labels, gestures, and the guard for slow
  machines. A page adds `model.ts` (built in a worker), `scene.ts`, `live.ts`, and `looks.ts`.
  `fit()` finds the view that fits a set of points into a part of the picture. A close view can
  use it to stay clear of the words, whatever their length in each language.
- **The still is the ruler.** `looks.ts` says how a still is framed; the CSS of the page places it
  with `--u` (pixels to a unit), `--cx`, and `--cy`; the live camera reads its scale and centre
  from that box. So still and live view agree at every size. Change the framing there.
- **Loading** follows the hero: still → idle → live. With reduced motion or data saver the page
  waits for the start key. Without WebGL2 or without scripts the still and the words stay, and
  controls that would do nothing are hidden (`needs-script`).
- **Stills** (`npm run explore [-- page]`) are shot with the pages' own code through
  `scripts/explore/`. `npm run explore:dots [-- page]` turns each model into the dots of the hub
  (weighted Voronoi stippling). Run both after changing how a model looks. In the table at the
  top of `render-explore.mjs`, `print` is the part of the still that goes on the small prints,
  `busy` runs the scene for a while first, `stops` makes one still for each place in the hangar,
  and `sheet` makes the front-page print larger.
- **Hangar.** `car/` holds the sedan: `form.ts` its curves, `body.ts`, `trim.ts`, `wheel.ts`, and
  `inside.ts` its parts, `coat.ts` how paint, glass, and lamps are drawn. `hall/` holds the ship,
  with `light.ts` for what the hall gives off and what polished surfaces mirror. `leg.ts` plans a
  drive, and `live.ts` flies the camera so that it stays inside the walls. The machines in the
  cabins come from the models of other pages, built in a second worker. The first of `PAINTS` in
  `scene.ts` is the paint of the owner's car; the page starts with it, and the stills and dots
  show it.
- **Résumé.** `record.ts` puts six entries together from `data/resume.yaml` and the content
  collections. `Entry.astro` writes one of them, in a cabin of the hangar and in `Record.astro`,
  the section under the other pages. The teleprinter prints them in short. Nothing is written twice.
- **Teleprinter.** `code.ts` turns text into beats by ITA2, and `machine.ts` prints one every
  150 ms, the speed of telex. Neither knows about the drawing, so `test:explore` reads the holes
  back as text. `ink.ts` writes the sheet and the tape into textures, one line or row at a time.
  Chinese characters go out as four figures each; that list (24 KB) loads with the first one.
- **Weight.** What takes long runs in a worker (`kit/inworker.ts`) or in small steps, so a page
  never holds up a phone. Pictures below the stage are `loading="lazy"`; keep big ones out of CSS
  backgrounds, which a browser fetches at once wherever they stand.
- **Data** (`npm run explore:data`) cuts public data down to small files: maps, heights, and the
  telegraph numbers. The raw files stay in the git-ignored `.cache/explore/`; the terms are in
  `THIRD_PARTY_NOTICES.md`.
- **What is real is said on the page.** Every page has notes under the stage on what is measured,
  what is simplified, and where facts come from. Simulated figures are called a toy or invented.
- **Words** live in the HTML, also the ones a script shows later; numbers come from `Intl` in the
  language of the page. That way the build-time translation covers everything (section 11).

### Other parts

- `src/posters/` draws each project's poster as SVG at build time. Unknown projects get a
  generated one from their name. Figures on a poster must come from the project entry.
- `Dial.astro` is a `<dialog>`; keys 1–7, arrows, and Esc work only while it is open.
- `Pass.astro` is the lanyard card in About. It hangs flat below 900 px and with reduced motion.
- CJK headings use Noto Sans cut to the characters in use. `npm run fonts:check` lists gaps.
  Characters that only the Explore pages use stand in files of their own. `npm run fonts` writes
  the CSS for them, `src/explore/hei.css`, with the list of characters each file holds, so a
  browser fetches both files at once there and only the smaller one everywhere else.

### Rules

- Yellow marks what can be pressed, what is current, or what needs attention. Text on yellow
  always uses `--on-signal`.
- On the Explore pages a switch that is on, or a key that is chosen, is yellow all over. Under the
  pointer it only gets a thin yellow line, so it still shows whether it is on. `--key` gives the
  keys of a page another ground.
- Text contrast target: WCAG AA (4.5:1 body, 3:1 large), in both themes.
- No id on `<header>`: it sticks to the top edge, and `LocaleScroll` would take it for the
  section being read.
- No Apple icons/assets, no SF Pro, no remote fonts.

## 6. Opening animation

- ≤ 2 seconds, overlay only (HTML content loads normally underneath; no content blocked).
- Plays on a fresh entry and on every refresh; internal links skip it once.
- Click / any key skips.
- `prefers-reduced-motion: reduce` → not played at all.
- Original design: “Q / L” line-drawing + signal-lock, inspired by the rhythm of the reference
  clip, not copied code/assets. No DeepSeek whale.
- No layout shift, no blocking of LCP; Lighthouse must stay 90+.

## 7. Testing and release gates

- Playwright screenshots in **Chromium, WebKit, Firefox** at desktop + iPhone widths.
- Check the hero scene, the theme change, and the dial in all three engines.
- `npm run test:explore`, also with `BROWSER=webkit` and `BROWSER=firefox`: every Explore page goes
  live on a wide screen and a phone, waits with reduced motion, works without scripts, and
  answers its main control.
- Lighthouse (mobile + desktop) ≥ 90 for Performance, Accessibility, Best Practices, SEO.
- Dead-link scan (internal + external), `html` validation, axe accessibility scan.
- Sensitive-data scan: phone, email, address, DOB, student ID, passport/visa, private keys.
- Manual phone check via local server on the LAN.
- Push only after brother says OK. Same for pushing `legacy-site-2023`.

## 8. Deployment

GitHub Actions → GitHub Pages. The workflow will build Astro and publish `dist/`.

Pages source is set to **GitHub Actions** (2026-11-15). The legacy Jekyll builder is no
longer triggered. The deploy key is independent of the Pages setting; it is only for
`git push`.

## 9. Commands (once scaffolded)

```bash
cd ~/projects/qz-homepage
npm install
npm run dev        # local preview
npm run build      # static build into dist/
npm run preview    # preview the production build
node design/shoot.mjs  # design screenshots (current phase)
```

## 10. Current decisions / open items

See `docs/open-questions.md`. The design direction, résumé, LinkedIn URL, animation
reference, blog migration, Pages setting, and deployment are settled. Remaining content
questions are CUDA team details, the DP paper’s authorship/venue, and RAG demo details.

## 11. Four-language build

English at `/` is the source of truth. The site is built in four static locales:

- English: `/`
- Simplified Chinese: `/zh/`
- Japanese: `/ja/`
- Korean: `/ko/`

`scripts/i18n-build.mjs` runs after `astro build`:

1. Parses every generated English HTML page with Cheerio.
2. Collects visible text blocks and `alt` / `title` / `aria-label` / meta values.
3. Translates only missing strings through the DeepSeek chat API using a fixed glossary
   and tone guide; every translation is cached in `src/i18n/cache/{zh,ja,ko}.json`.
4. Writes localized HTML under `dist/{zh,ja,ko}/`, rewrites internal links,
   preserves the current page in the language switcher, adds `hreflang` / canonical /
   `og:locale`, and generates localized RSS feeds.
5. Appends the localized URLs to `dist/sitemap-0.xml`.

The switcher labels each language in its own name (English / 中文 / 日本語 / 한국어) with a
flat, inline-SVG flag; the labels are intentionally not translated. A language switch is a
full navigation between those static documents.
`components/LocaleScroll.astro` records the section under the viewport top and its offset
before the switch, restores it on the next page (hidden until applied so the top never
flashes), and is covered by `npm run test:locale`.

Three rules for the markup:

- One English string has one translation everywhere. A word with two meanings needs two wordings
  in English (the dial says “Focus at”, because “Focus” already stands for a field of interest).
- Inside an element with `data-i18n-parts`, every inner element that holds words is a string of
  its own. Use it for labels and lists that mix words with icons, numbers, or live values.
- Text in `<svg>`, also its `aria-label`, is skipped: put the label on a wrapper. `data-i18n-skip`
  leaves an element as it is.

A number and its unit are kept on one line in every language (`polish()` joins them; the English
source uses `&nbsp;`).

The cache is committed. CI runs `npm run i18n:offline`, which rebuilds locales without an
API key and fails if a new English string has no cached translation. Local runs use
`npm run i18n` (key from `DEEPSEEK_API_KEY` or the local DSH credentials file). No API key
is exposed to the browser or committed.

When adding or editing English content, run `npm run build && npm run i18n`, check the
affected `/zh/`, `/ja/`, and `/ko/` pages, and commit the updated cache.
