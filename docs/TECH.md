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
- Explore: a hub and twelve live pages about the owner's work and the places in it, at `/explore/`
  (section 5). The résumé goes with them: degrees, skills, and certificates are on the front page
  too, and every live page shows the entries it belongs to.
- Countdown music: one minute, made in code, that runs with the clock. It is on by default: the
  first click of a visit starts it, which on a first visit is the click that starts the opening,
  and the key in the header turns it off for good (section 5). Pages change in place, without a
  new document, so it plays on over every link (section 3).
- Opening animation: a ship cruising into the stars waits for a click, a tap, or a key. Then it
  counts 3, 2, 1 on the beat of the music, which the click has started, goes on the fourth beat,
  and nears the speed of light until the page comes out of the flash, about 5 s after the click;
  Escape skips it. Plays once in a visit: not again on a refresh or after a link (section 6).
- Hangar arrival: on the way into the hangar the same ship drops out of warp in front of the earth,
  on a beat, the windows of the hall in its bow light up, and the camera goes in through them. Once
  in a visit; by itself after a link of the site, after a click where a visit starts (section 6).
- Four legacy course-note posts migrated and published with a “Course notes” label; RAG demo entry is public as “In progress”.
- pigy Android app entry is public as “In progress”, with its milestone status and no public repository/build claim.
- Self-hosted fonts, OG card, 2023 pig-avatar favicon and profile, robots.txt.
- Local QA scripts: `npm run check`, `npm run test:intro`, `npm run test:explore`,
  `npm run test:music`, `npm run test:nav`, `npm run qa:browsers`, `npm run qa:pages`, `npm run check:links`, `npm run check:private`,
  `npm run fonts:check`, `scripts/axe.mjs`, `scripts/record-intro.mjs`.
- Artwork scripts, run by hand and committed: `npm run scene`, `npm run explore`,
  `npm run explore:dots`, `npm run explore:data`, `npm run og`, `npm run fonts`, `npm run music`, `npm run opening`,
  `npm run arrival`.
- Lighthouse, gzip on, dark theme, on a Mac with a GPU, where the live scenes load. Performance
  on the four home pages: mobile 92–96, desktop 99–100 (the router of section 3 costs about a point
  on a phone: 5.7 KB more script). On the Explore pages, the hub included:
  mobile 93–98, desktop 100. Accessibility, best practices, and SEO are 100 everywhere.
- Opening animation videos: `docs/media/opening-desktop` and `docs/media/opening-mobile`, each as
  `.webm` and `.mp4`.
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

### One document for the whole visit (`src/lib/page.ts`)

`<ClientRouter fallback="swap" />` in `BaseLayout` fetches the next page and swaps it in place,
so the countdown music plays on over a link. A page comes at once, as after a full load: the root
of a view transition has no animation, and only the theme key slides its sheet, by setting
`data-sheet` on `<html>` for the length of its own transition. Links that leave for a file
(`download`, RSS, the résumé) and pages without the router still load as before.

- **A module runs once in a visit.** What a page starts goes through `onPage(start, { where })`:
  it runs on the first page and on every later page that has `where`, once the page's scripts have
  run. `early: true` runs it before the new page is shown, for what would jump a moment later
  (the music key, the dial key). A function `start` returns, and every listener given its
  signal, ends when the visitor leaves.
- **`pageSignal(el)`** is that signal. For an element of a page already left, while its live view
  was still loading, it is aborted from the start, so nothing is left running for a page nobody sees.
- **Inline scripts run once too.** The header and `LocaleScroll` set up every new page on
  `astro:after-swap` and let go of the last one's listeners. The blog filter and the address keys
  of four Explore pages (`#line` and the like) carry `data-astro-rerun`.
- **What scripts put on `<html>`** (`data-theme`, `data-music`, `--music-at`) is copied to every new
  page in `astro:before-swap` (`BaseLayout`), since the router gives `<html>` the new page's attributes.
- **Leaving lets go.** The Explore `Player`, the hero (`scene/mount.ts`), the hub, the viewfinder's
  rooms, and the teleprinter's sound stop their frames, observers, listeners, workers, and WebGL.
  A listener on `window`, `document`, or `<html>` always takes the page's signal.
- **Safari** counts WebGL that was let go against its sixteen contexts until it collects the memory;
  then it throws the oldest away itself, with two console lines. Those are contexts of pages left
  behind. To stay well under, `accelerated()` and `able()` (`scene/support.ts`) ask once a visit.
- The opening runs once, with the first document. Its script is not run again for a page that
  comes in place, and if back or forward changes the page while it still waits, it goes with it.
- The hangar's arrival comes in place too: `src/opening/landing.ts` runs once a visit, fetches its
  pictures in `astro:before-preparation`, shows the hangar's overlay in `astro:before-swap`, before
  the new page is painted, and starts it in `astro:after-swap`.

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
| `/explore/` | 26,581 dots that form the globe with the routes of `earth` and, row by row, the model of each page in 9,000 of them | Natural Earth; the pages' own models |
| `hangar` | The owner's car, a 2024 Mazda3 GT sedan, on the turntable of a spaceship. Six cabins hold the résumé, and the car drives to each. Its doors, hood and trunk open; under the hood the parts are named | Mazda Canada's specifications and owner's manual; the résumé; NASA's Blue Marble |
| `campus` | The UVic campus on a turntable. Ring Road is the dial; one lap is seven years | OpenStreetMap; the résumé |
| `coasts` | The Pearl River mouth and the sea around Victoria at one scale. A gantry turns one into the other | OpenStreetMap, public elevation data |
| `bridge` | A coach ride over the Hong Kong–Zhuhai–Macao Bridge, with its tunnel | OpenStreetMap; the sources listed on the page |
| `machines` | Six exhibits that come apart, one for each job, project, or study | Invented, after the kind of machine |
| `network` | Sixteen sensors that talk by sound, a flood of false messages, and a guard | A toy after the IEEE Access paper. Its numbers are its own |
| `line` | An invented board line, a changeover, and the plan that shortens the stop | After the Flextronics dashboard, not its data |
| `digits` | k-nearest neighbours: a drawn digit, 4,096 others, a bitonic sort on the graphics chip | After the CUDA group project. The digits are generated |
| `posters` | Nine sheets in two inks, hanging from a line, each with a part that moves. The newest hangs in front, now Liuxi's, so the page opens on it and the hub's dots and the prints show it | The projects and places of the site |
| `scenes` | One camera for all of it: lens, aperture, focus, shutter, hour, film, and prints to save | The models of the pages before it |
| `teleprinter` | A machine that prints what is typed, and punches it into a tape by the real code | The blog; the résumé; the telegraph alphabet ITA2; Unihan for the numbers of Chinese characters |
| `earth` | Earth Online: a globe that turns, with the places the owner has explored so far and the eleven routes between them. A route that is picked comes round to the front | Natural Earth; the owner's places and routes |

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
  `busy` runs the scene for a while first, and `stops` makes one still for each place in the hangar.
- **Hangar.** `car/` holds the sedan: `form.ts` its curves, `body.ts`, `trim.ts`, `wheel.ts`, and
  `inside.ts` its parts, `coat.ts` how paint, glass, and lamps are drawn. The doors, the hood and the
  trunk lid are pieces of their own that turn on the hinges in `open.ts`; `inner.ts` draws what they
  uncover, and `bay.ts` the engine bay. The paint is laid by how far along the car a point stands
  (`u_ruler`), so an open door takes the paint where it is. `hall/` holds the ship,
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
- **Earth.** `globe/routes.ts` holds the places and the routes, for the hub and for `earth`.
  `MIDDLE` is the point of the earth that faces the reader at first, chosen so that every place
  is in sight. The globe is one sphere: its shader draws land, sea, the 15° grid and the lines in
  the water from `public/explore/globe-shore.webp`, the distance to the nearest shore
  (`npm run explore:data -- shore`, from Natural Earth at 1:50m). A route is a tube along the great
  circle that rises by a share of its length. The light stands behind the reader's left shoulder
  and turns with the camera, so the shadows are drawn again every frame. On the hub the row of
  `earth` calls up the globe itself, so that page has no dots of its own and the tour skips it.
- **Weight.** What takes long runs in a worker (`kit/inworker.ts`) or in small steps, so a page
  never holds up a phone. Pictures below the stage are `loading="lazy"`; keep big ones out of CSS
  backgrounds, which a browser fetches at once wherever they stand.
- **Data** (`npm run explore:data`) cuts public data down to small files: maps, heights, the distance
  to the shore, and the telegraph numbers. The raw files stay in the git-ignored `.cache/explore/`; the terms are in
  `THIRD_PARTY_NOTICES.md`.
- **What is real is said on the page.** Every page has notes under the stage on what is measured,
  what is simplified, and where facts come from. Simulated figures are called a toy or invented.
- **Words** live in the HTML, also the ones a script shows later; numbers come from `Intl` in the
  language of the page. That way the build-time translation covers everything (section 11).

### Music (`src/music/`, `scripts/music/`)

One minute in C minor at 120 beats, so every second falls on a beat, and the hit stands at :00.

| Seconds | What happens |
| --- | --- |
| 0–16 | The hit, then the theme: horns and strings over drums |
| 16–28 | Bass and clockwork; a telegraph key sends QZ in Morse code, three times |
| 28–44 | The bass climbs one step with every bar |
| 44–55 | Everything waits on the dominant; the snare goes from quarters to thirty-seconds |
| 55–60 | Five blows, one a second, and a cymbal played backwards into the next minute |

- **Made in code.** `score.mjs` has the notes, `voices.mjs` the instruments, `desk.mjs` the mix,
  and `dsp.mjs` the oscillators, filters, and rooms. There are no samples. `npm run music` needs
  ffmpeg with `libmp3lame` and writes the same file every time.
- **The minute is a circle.** Whatever still rings at the end goes on at the start. MP3 adds a gap
  at both ends of a file, so `countdown.mp3` has two more seconds of the circle on each side, and
  the player loops exactly 60 seconds inside. That margin is `LEAD` in `render-music.mjs` and in
  `player.ts`.
- **The clock is the position.** `player.ts` starts the loop at the second of the clock, so a
  refresh or another tab is in step too, and nothing is remembered but on or off. Everything that
  moves with the music, the edge of the key, the bars, and the line under the header, is CSS set
  to the same second by `--music-at`.
- **One player for the visit.** Pages change in place (section 3), so the speaker, the file, and
  the loop stay; `music(key)` is handed the key of every new page before it is shown.
- **On or off.** `music: click` in `site.yaml`: the first click or tap of a visit starts it, unless
  the visitor turned it off before. The keyboard does not, for who has not asked: they may be
  listening to a screen reader. (`music: key` would wait for the key.) What was pressed stays in
  `localStorage`; what began by itself lasts for the visit, in `sessionStorage`. The file is loaded
  after the first wish, or while the opening waits on a first visit, so that the music is there
  with the click that starts it (not with Save-Data on, and not for who turned it off). That fetch
  starts two seconds after the page has loaded: sooner, Lighthouse counts the 1.2 MB into the
  largest paint of the page on a phone (75 instead of 96). If the
  browser wants a click first, the key says so with a yellow foot
  (`data-state="waiting"`). Under the opening the key does not hop to be noticed; it does when the
  page is there.
- **Quiet** when the page is hidden, when another tab turned it off, and when the file fails: then
  the key goes back, and the next press tries again. Also while something on the page plays a
  sound of its own: a click on an element marked `data-own-sound` (a video's play button) does
  not start the music, and `hush()` stops it without remembering anything, until the key is
  pressed or the next page comes. On an iPhone it follows the silent switch, as
  Web Audio does there.
- `npm run test:music` closes the speaker before it listens, so nobody hears the tests.

### Other parts

- `src/posters/` draws each project's poster as SVG at build time. Unknown projects get a
  generated one from their name. Figures on a poster must come from the project entry.
- `Dial.astro` is a `<dialog>`; keys 1–7, arrows, and Esc work only while it is open.
- `Shots.astro` shows a project's screenshots (`shots` in its entry; pictures from
  `npm run shots`) and opens one large in a `<dialog>`: arrows or a swipe for the next, Esc or a
  click beside it to close. The links point at the pictures themselves, so it works without
  scripts. Screenshots stay on the project's own page. A project with `lead` leads the home page
  on a row of its own: its poster in the first of the four columns, its words in the others.
  On a phone it is simply the first poster on the rack.
- `Video.astro` is a picture and a link to YouTube until play is pressed; only then does the
  player come, from youtube-nocookie.com. Nothing is asked of YouTube before that.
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
- A page comes in pieces. What stands first on a phone stands first in the source, too: a part that
  CSS `order` moves down is drawn at the top until the rest arrives, and then everything jumps.
  The stages of the Explore pages do change the order, so they show only their title until the whole
  stage is there (`.stage:not(:has(+ *))` in `explore.css`).
- No id on `<header>`: it sticks to the top edge, and `LocaleScroll` would take it for the
  section being read.
- No Apple icons/assets, no SF Pro, no remote fonts.
- No recorded or borrowed music. A change to the piece goes through the score.

## 6. Opening animation

- An overlay over the page, which loads normally underneath; nothing of the page waits for it.
- Shows once in a visit (a tab, while it is open). When the ship goes off, or on Escape,
  `sessionStorage` keeps `qz-intro-seen`; after that no refresh and no link shows it. Who refreshes
  while it still waits sees it again. Pages that change in place never run it. `?intro=off` leaves
  it out of that one load and does not count as seen.
- The click that starts it also starts the music (`music: click`), unless the visitor turned the
  music off before.
- It waits for the visitor. A click, a tap, any key, or the wheel starts a countdown (`ready`): the
  music is at the second of the clock with a beat every half second, so the first beat at least
  150 ms away says 3 and opens the side pods, the next 2 and the outer engines, the next 1 and the
  middle one. On the fourth beat the ship goes (`boost`), 1.65–2.15 s after the click. Then it dips
  as the turbo opens, the camera keeps up with it for about a second and then loses it, the stars
  close by rush past ever faster and those far off stretch into lines and gather towards the light
  ahead, and the flash is full 2.45 s after it went. The page comes through in 0.6 s: about 5 s from
  the click to the page. Escape skips it in 0.3 s, at any time.
- The user asked for it slower (2026-12-20: the boost of 1.7 s did not feel like nearing the speed
  of light) and for a prelude after the click; the countdown is that prelude.
- `prefers-reduced-motion: reduce` → not shown at all. Without scripts it stays hidden.
- Original design. The whole follows the mood of the title screen of *Honkai: Star Rail*: a ship
  flying into the stars, a press to start. The ship is ours, in the mood of the big ships of
  *Arknights: Endfield*, without the shape of any of them. No picture, model, logo, text, music, or
  font of either game.
- No layout shift, no blocking of LCP; Lighthouse must stay 90+.
- Nothing that the front page shows large right afterwards: not the owner's name, not its 48°.

### How it runs

| Time | What happens |
| --- | --- |
| Until a press | The ship cruises towards a point of light, stars stream past, the engines burn, red and green lights are on and white strobes flash twice every two seconds. *Click to start*, or *Tap to start* where nothing hovers |
| 0–0.22 s | The ship dips as its engines open; the flames grow |
| 0.22–0.9 s | It pulls away into the light, trailing blue; the stars stretch into lines |
| 0.88–1.16 s | The light ahead flashes over the whole screen |
| 1.16–1.68 s | The page comes through the flash |

- The ship is a model, `scripts/explore/ship.ts`, drawn by the renderer of the Explore pages.
  `npm run opening` (`scripts/render-opening.mjs`) draws it from behind, once for a wide screen and
  once for a tall one, into `public/opening/ship-{wide,tall}-*.avif` (30–65 KB each), and writes
  the camera and where the engines and lights are to `src/opening/ship.json`. Visitors get the
  pictures, so the model may be as detailed as it likes. The script warns when the ship touches the
  edge of its picture.
- `Opening.astro` draws the sky, the stars, the light ahead, the flames and trails of the engines,
  and the lights of the ship on one canvas, with the camera the ship was drawn with, so they sit on
  the picture at every size of the window.
- `<Opening />` stands first in `<body>`. At the end of it, a slow line would paint the light page
  first and cover it with the dark opening a second later.
- The class `intro-active` on `<html>` goes when the page has come through. The live hero and the
  Explore pages start after that, so nothing else works while the ship moves.
- Space, the arrows, Page Up/Down, Home, End, and the wheel start the ship instead of scrolling the
  page under it.
- On a touch screen the click comes after the press. The script drops the click that belongs to the
  start, or it would follow a link behind the opening.
- The words are set in the display face. Their Chinese, Japanese, and Korean are in the translation
  caches, and `npm run fonts` puts their characters into the heading fonts.

### The hangar's arrival

The user asked for it on 2026-12-20: the hangar plays the ship arriving by warp in front of the
earth, then goes into the hangar, also once. `src/opening/arrival.ts` draws it in the overlay of
`Opening.astro`, which `BaseLayout` gives `arrival` on the hangar (`data-mode="arrival"`).

- Once in a visit, by `sessionStorage` `qz-hangar-seen`, set when it starts. Never on reduced
  motion, without scripts, or with `?intro=off`.
- Coming from another page of the site (`landing.ts`), it starts by itself; a press skips it in
  0.3 s, and the click of that press is dropped. A visit that starts at the hangar gets it in place
  of the opening: it waits for a click, a tap, a key or the wheel, as the opening does (the click
  starts the music), and sets `qz-intro-seen` too, so no opening follows on the front page.
- On a beat: the ship comes out on the first beat at least 1.1 s after the start, later by a beat
  if its picture is not there yet. Escape skips it at any time.

| After the ship comes out | What happens |
| --- | --- |
| Before | Light gathers at the point where it will come out; the stars are drawn in towards it, rings close in |
| 0 s | A flash and a ring going out; the ship bursts out of the point, smeared back and blue, and the camera shakes |
| 0–1.5 s | It brakes, then glides to a stop before the earth, its strobes flashing |
| 2.0–2.5 s | The lights of the hall come on, pane by pane from aft to fore, some with a flicker |
| 2.5–3.5 s | The camera goes for the middle pane, faster and faster; the windows grow till all is their light |
| 3.5–4.15 s | The hangar comes through the light |

- `npm run arrival` (`scripts/render-arrival.mjs`) draws the ship from ahead, with a camera that
  looks along its way, for a wide and a tall screen (`public/arrival/ship-*.avif`), and writes where
  its way vanishes, its lights, and the four corners of every pane of the hall to
  `src/opening/arrival.json`. As the ship comes nearer, its picture grows about that point. The
  hall's windows are drawn dim; the page lights them pane by pane, its own panes over the picture,
  so they stay sharp as the camera comes near.
- The earth is drawn in Node from NASA's Blue Marble at full size, nine samples a pixel, with the
  light of the hangar's window (`public/arrival/earth-*.avif`), and the page puts it where the same
  camera sees it.
- Near the hall only the part of a picture that is on the screen is drawn, so the last frames are
  as quick as the others (60 fps in all three browsers).

## 7. Testing and release gates

- Playwright screenshots in **Chromium, WebKit, Firefox** at desktop + iPhone widths.
- Check the hero scene, the theme change, and the dial in all three engines.
- `npm run test:explore`, also with `BROWSER=webkit` and `BROWSER=firefox`: every Explore page goes
  live on a wide screen and a phone, waits with reduced motion, works without scripts, and
  answers its main control. Every option of every choice can be picked and left again. The clicks
  are real and never forced, so a key that something else covers fails.
- `npm run test:intro`: the opening shows once in a visit, not on a refresh or after a link, and
  waits for the visitor; a click, a tap, a key, or the wheel starts the countdown, the ship goes on
  the fourth beat of the music, and the page is there 3 s later; Escape ends it in 0.3 s. The click
  starts the music. It scrolls and moves nothing on the page, does not press a link
  behind it, and speaks every language of the site, in all three browsers. The hangar's arrival:
  it waits where a visit starts, then goes into the hall on a beat; after a link it starts by
  itself; a click cuts it short without pressing the link behind it; once in a visit, and no
  opening after it.
- `npm run test:music`: nothing is loaded before the first click, except while the opening waits:
  then the file comes, and the click that starts the opening starts the music at once, but not for
  who turned it off. The music is at the second of the
  clock, has no seam, goes on over a link without a break, keeps the choice, and is quiet on a
  hidden page. The `key` setting is tried too.
- `npm run test:nav`: walks the site by its links twice round, in all three browsers. One document
  throughout, the music and the theme on every page, every drawing alive again, no WebGL kept for
  a page left behind, no frames on a page without drawings, no listeners piling up; then back, a
  language switch, and the opening once in the visit.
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
