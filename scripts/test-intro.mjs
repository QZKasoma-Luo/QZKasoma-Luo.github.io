// `npm run test:intro`: the opening, in three browsers. It shows once in a visit: not again on a
// refresh or after a link of the site, and not with reduced motion. It waits for the visitor: a
// click, a tap, a key or the wheel sends the ship off, and the page is there a little under two
// seconds later. Escape skips it. Nothing under it scrolls or is pressed meanwhile, and then the
// page is free. The click that sends it off also starts the music (site.yaml, music: click).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const only = process.argv.slice(2);
const engines = Object.entries({ chromium, webkit, firefox }).filter(([name]) => !only.length || only.includes(name));
const DESKTOP = { viewport: { width: 1440, height: 900 } }, PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true };
/** From the press to the free page, and from Escape to the free page. A busy machine may be a little late. */
const BOOST = 1680, ESCAPE = 300, LATE = 250;
let failures = 0;

/** Runs in the page before anything else: notes when each state of the opening begins, and layout shifts. */
const watch = () => {
  const seen = (window.opening = { at: {}, moved: 0 });
  new MutationObserver(() => {
    const el = document.getElementById('qz-intro');
    if (el) seen.at[el.dataset.state ?? 'idle'] ??= performance.now();
    else if (Object.keys(seen.at).length) seen.at.gone ??= performance.now();
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state'] });
  if (PerformanceObserver.supportedEntryTypes.includes('layout-shift'))
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => (seen.moved += entry.value))).observe({ type: 'layout-shift', buffered: true });
};
const reach = (page, state, timeout = 6000) => page.waitForFunction((s) => window.opening.at[s] !== undefined, state, { timeout }).then(() => true, () => false);
const times = (page) => page.evaluate(() => window.opening.at);
const scrolled = (page) => page.evaluate(() => window.scrollY);
/** Nothing of it is left, what waits for its end may start, and the window belongs to the page. */
const free = (page) =>
  page.evaluate(() => !document.getElementById('qz-intro') && !document.documentElement.classList.contains('intro-active') && Boolean(document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('main')));
/** It is in the page and does not show. */
const idle = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('qz-intro');
    return Boolean(el) && getComputedStyle(el).display === 'none' && el.dataset.state === undefined && !document.documentElement.classList.contains('intro-active');
  });
/** A new visit: a new tab has a storage of its own. */
const anew = async (page) => {
  await page.evaluate(() => sessionStorage.clear());
  await page.reload({ waitUntil: 'load' });
};
/** The music, without a sound: the speaker of the page is made quiet before anything plays. */
const quiet = () => {
  const { connect } = AudioNode.prototype, muted = new WeakMap();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to !== this.context.destination) return connect.call(this, to, ...rest);
    if (!muted.has(this.context)) muted.set(this.context, connect.call(new GainNode(this.context, { gain: 0 }), to));
    return connect.call(this, muted.get(this.context), ...rest);
  };
};
const music = (page) => page.getAttribute('[data-music-key]', 'data-state');
/** The words it shows, as the browser shows them: "Tap to start" where nothing hovers. */
const words = (page) => page.evaluate(() => [...document.querySelectorAll('#qz-intro :is(.intro-corner, .intro-start)')].map((el) => el.innerText.trim()).join(' / '));

const run = async ([name, engine]) => {
  // Firefox wants a home it can write to.
  const browser = await engine.launch(name === 'firefox' ? { env: { ...process.env, CFFIXED_USER_HOME: mkdtempSync(join(tmpdir(), 'qz-ff-')) } } : {}), lines = [];
  const check = (what, ok, extra = '') => {
    lines.push(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${what}${extra !== '' ? ` — ${extra}` : ''}`);
    if (!ok) failures += 1;
  };
  const visit = async (path, options, test) => {
    const context = await browser.newContext(options), page = await context.newPage(), errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    if (options.javaScriptEnabled !== false) {
      await page.addInitScript(watch);
      await page.addInitScript(quiet);
    }
    await page.goto(new URL(path, base).href, { waitUntil: 'load' });
    await test(page);
    if (errors.length) check(`no errors on ${path}`, false, errors[0]);
    await context.close();
  };

  await Promise.all([
    visit('/', DESKTOP, async (page) => {
      check('a visit shows it', await reach(page, 'waiting'));
      check('nothing of the page can be painted before it', await page.evaluate(() => document.body.firstElementChild.id === 'qz-intro'));
      check('screen readers do not hear it', (await page.getAttribute('#qz-intro', 'aria-hidden')) === 'true');
      check('it asks for a click', /^PORTFOLIO \/ 2026 \/ 27 \/ CLICK TO START$/i.test(await words(page)), await words(page));
      // It must not end on its own: the opening before this one was over after two seconds.
      await page.waitForTimeout(2200);
      check('it waits for the visitor', (await times(page)).boost === undefined && (await page.locator('#qz-intro').isVisible()));
      check('the music waits for the visitor too', (await music(page)) === 'off');
      await page.mouse.click(700, 450);
      check('a click sends the ship off', await reach(page, 'boost', 1000));
      check('and starts the music', await page.waitForFunction(() => ['loading', 'on'].includes(document.querySelector('[data-music-key]')?.dataset.state), null, { timeout: 1000 }).then(() => true, () => false), await music(page));
      await reach(page, 'gone');
      const { boost, gone } = await times(page);
      check('and the page is there in under two seconds', gone - boost > BOOST - 200 && gone - boost < BOOST + LATE, `${Math.round(gone - boost)} ms`);
      check('then the page is free', await free(page));
      const moved = await page.evaluate(() => window.opening.moved);
      check('nothing on the page moves for it', moved < 0.01, moved.toFixed(4));

      await page.reload({ waitUntil: 'load' });
      check('a refresh in the same visit does not show it again', await idle(page));
      await page.click('header a[href="/blog/"]');
      await page.waitForURL(/\/blog\/$/, { waitUntil: 'load' });
      check('nor does a link of the site', await idle(page));
      // Back is in place too: let it finish before the next load.
      await page.goBack();
      await page.waitForFunction(() => location.pathname === '/' && document.getElementById('projects') && !document.documentElement.hasAttribute('data-astro-transition'));

      await anew(page);
      check('a new visit shows it again', await reach(page, 'waiting'));
      await page.keyboard.press('Space');
      check('a key sends the ship off', await reach(page, 'boost', 1000));
      await reach(page, 'gone');
      check('and Space does not scroll the page under it', (await scrolled(page)) === 0, `${await scrolled(page)} px`);

      await anew(page);
      await reach(page, 'waiting');
      await page.mouse.move(700, 450);
      await page.mouse.wheel(0, 600);
      check('the wheel sends the ship off', await reach(page, 'boost', 1000));
      await page.keyboard.press('Escape');
      await reach(page, 'gone');
      const at = await times(page);
      check('Escape cuts it short', at.leaving - at.boost < 700 && at.gone - at.leaving < ESCAPE + LATE && (await free(page)), `${Math.round(at.gone - at.boost)} ms in all`);
      check('and the wheel did not scroll the page under it', (await scrolled(page)) === 0, `${await scrolled(page)} px`);

      await anew(page);
      await reach(page, 'waiting');
      await page.keyboard.press('Escape');
      await reach(page, 'gone');
      await page.reload({ waitUntil: 'load' });
      check('skipped with Escape, it stays away for the visit', await idle(page));
    }),
    // The place of a link, pressed while the opening covers it.
    visit('/?intro=off', PHONE, async (page) => {
      check('?intro=off leaves it out', await idle(page));
      const link = page.locator('main a[href="#projects"]').first(), box = await link.boundingBox();
      await page.goto(base, { waitUntil: 'load' });
      await reach(page, 'waiting');
      const touch = await page.evaluate(() => matchMedia('(hover: none)').matches), said = await words(page);
      check(`it asks for a ${touch ? 'tap' : 'click'}`, new RegExp(`${touch ? 'TAP' : 'CLICK'} TO START$`, 'i').test(said), said);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      check('a tap sends the ship off', await reach(page, 'boost', 1000));
      await reach(page, 'gone');
      check('then the page is free', await free(page));
      check('and the tap did not press the link behind it', !new URL(page.url()).hash, page.url());
      await link.tap();
      check('the next tap does', await page.waitForURL(/#projects$/, { timeout: 3000 }).then(() => true, () => false));
    }),
    // It used to stay away from the hangar, whose car it showed. It shows a ship now.
    visit('/explore/hangar/', DESKTOP, async (page) => check('the hangar shows it too', await reach(page, 'waiting'))),
    visit('/', { ...DESKTOP, reducedMotion: 'reduce' }, async (page) => check('reduced motion leaves it out', await idle(page))),
    visit('/', { ...DESKTOP, javaScriptEnabled: false }, async (page) => check('without scripts it does not cover the page', !(await page.locator('#qz-intro').isVisible()))),
    ...['zh', 'ja', 'ko'].map((lang) =>
      visit(`/${lang}/`, DESKTOP, async (page) => {
        await reach(page, 'waiting');
        const said = await words(page);
        check(`it speaks ${lang}`, !/[a-z]{4}/i.test(said), said);
      }),
    ),
  ]);
  await browser.close();
  console.log(lines.join('\n'));
};

await Promise.all(engines.map(run));
console.log(`\nOpening: ${failures ? `${failures} failed` : 'all passed'}.`);
process.exitCode = failures ? 1 : 0;
