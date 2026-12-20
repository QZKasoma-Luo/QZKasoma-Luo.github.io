// `npm run test:intro`: the opening, in three browsers. It plays on a visit and on a refresh, but
// not after a link of the site itself and not with reduced motion. It takes two seconds, any key or
// press ends it, and then the page is free.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const only = process.argv.slice(2);
const engines = Object.entries({ chromium, webkit, firefox }).filter(([name]) => !only.length || only.includes(name));
const DESKTOP = { viewport: { width: 1440, height: 900 } }, PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true };
/** From its first moving picture to the free page. A busy machine may be a little late. */
const LENGTH = 2000, LATE = 250;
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
/** Nothing of it is left, what waits for its end may start, and the window belongs to the page. */
const free = (page) =>
  page.evaluate(() => !document.getElementById('qz-intro') && !document.documentElement.classList.contains('intro-active') && Boolean(document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('main')));
/** It is in the page and does not show. */
const idle = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('qz-intro');
    return Boolean(el) && getComputedStyle(el).display === 'none' && el.dataset.state === undefined && !document.documentElement.classList.contains('intro-active');
  });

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
    if (options.javaScriptEnabled !== false) await page.addInitScript(watch);
    await page.goto(new URL(path, base).href, { waitUntil: 'load' });
    await test(page);
    if (errors.length) check(`no errors on ${path}`, false, errors[0]);
    await context.close();
  };

  await Promise.all([
    visit('/', DESKTOP, async (page) => {
      check('a visit plays it', await reach(page, 'playing'));
      check('nothing of the page can be painted before it', await page.evaluate(() => document.body.firstElementChild.id === 'qz-intro'));
      check('screen readers do not hear it', (await page.getAttribute('#qz-intro', 'aria-hidden')) === 'true');
      await reach(page, 'gone');
      const { waiting, playing, gone } = await times(page);
      check('it waits for its letters a moment at most', playing - waiting < 200 + LATE, `${Math.round(playing - waiting)} ms`);
      check('it takes two seconds', gone - playing < LENGTH + LATE, `${Math.round(gone - playing)} ms`);
      check('then the page is free', await free(page));
      const moved = await page.evaluate(() => window.opening.moved);
      check('nothing on the page moves for it', moved < 0.01, moved.toFixed(4));

      await page.reload({ waitUntil: 'load' });
      check('a refresh plays it again', await reach(page, 'playing'));
      await page.keyboard.press('Escape');
      await reach(page, 'gone');
      const { leaving, gone: end } = await times(page);
      check('a key ends it', end - leaving < 320 + LATE && (await free(page)), `${Math.round(end - leaving)} ms`);

      await page.click('header a[href="/blog/"]');
      await page.waitForURL(/\/blog\/$/, { waitUntil: 'load' });
      check('a link of the site does not play it', await idle(page));
      await page.reload({ waitUntil: 'load' });
      check('a refresh after that does', await reach(page, 'playing'));
    }),
    // The place of a link, pressed while the opening covers it.
    visit('/?intro=off', PHONE, async (page) => {
      check('?intro=off leaves it out', await idle(page));
      const link = page.locator('main a[href="#projects"]').first(), box = await link.boundingBox();
      await page.goto(base, { waitUntil: 'load' });
      await reach(page, 'playing');
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await reach(page, 'gone');
      const { leaving, playing } = await times(page);
      check('a tap ends it', leaving - playing < 1000 && (await free(page)));
      check('and does not press the link behind it', !new URL(page.url()).hash, page.url());
      await link.tap();
      check('the next tap does', await page.waitForURL(/#projects$/, { timeout: 3000 }).then(() => true, () => false));
    }),
    visit('/', { ...DESKTOP, reducedMotion: 'reduce' }, async (page) => check('reduced motion leaves it out', await idle(page))),
    visit('/', { ...DESKTOP, javaScriptEnabled: false }, async (page) => check('without scripts it does not cover the page', !(await page.locator('#qz-intro').isVisible()))),
    ...['zh', 'ja', 'ko'].map((lang) =>
      visit(`/${lang}/`, DESKTOP, async (page) => {
        await reach(page, 'playing');
        const hint = await page.textContent('#qz-intro p.intro-foot');
        check(`it speaks ${lang}`, !/[a-z]{4}/i.test(hint), hint);
      }),
    ),
  ]);
  await browser.close();
  console.log(lines.join('\n'));
};

await Promise.all(engines.map(run));
console.log(`\nOpening: ${failures ? `${failures} failed` : 'all passed'}.`);
process.exitCode = failures ? 1 : 0;
