// `npm run test:nav`: the site changes pages in place (src/lib/page.ts), so the music plays on. In
// three browsers this walks the site by its links, twice round, and checks that the page stays one
// document, that the music and the theme go along, that every page comes up as after a full load,
// and that a page left behind lets go of what it held: its WebGL, its frames and its listeners.
// Back, a language switch and a refresh come last. The tests themselves make no sound.
//
// BASE_URL=http://127.0.0.1:4322/ npm run test:nav [-- chromium webkit firefox]
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PAGES, href } from '../src/explore/pages.ts';

const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const only = process.argv.slice(2);
const engines = Object.entries({ chromium, webkit, firefox }).filter(([name]) => !only.length || only.includes(name));
const KEY = '[data-music-key]';
/** One round: home, the Explore hub, every Explore page by the rail, then pages without a drawing. */
const ROUND = ['/', '/explore/', ...PAGES.map((p) => href(p.id)), '/blog/', '/projects/', '/research/'];
let failures = 0;

/** Runs before the page: counts speakers, WebGL contexts, frames and the listeners on the window. */
const watch = () => {
  const seen = (window.seen = { id: Math.random(), visit: 0, loads: 0, speakers: [], starts: 0, gl: [], frames: 0, listeners: [] });
  document.addEventListener('astro:before-swap', () => (seen.visit += 1));
  document.addEventListener('astro:page-load', () => (seen.loads += 1));

  // Silence: everything that would reach the speaker goes through a gain of nought.
  const { connect } = AudioNode.prototype, { start } = AudioBufferSourceNode.prototype, quiet = new WeakMap();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to !== this.context.destination) return connect.call(this, to, ...rest);
    if (!quiet.has(this.context)) {
      const gain = new GainNode(this.context, { gain: 0 });
      connect.call(gain, to);
      quiet.set(this.context, gain);
      seen.speakers.push(this.context);
    }
    return connect.call(this, quiet.get(this.context), ...rest);
  };
  AudioBufferSourceNode.prototype.start = function (...args) {
    seen.starts += 1;
    return start.apply(this, args);
  };

  const { getContext } = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const made = getContext.call(this, type, ...rest);
    if (made && /webgl/.test(type) && !seen.gl.some((g) => g.gl === made)) seen.gl.push({ gl: made, canvas: this, visit: seen.visit, path: location.pathname });
    return made;
  };
  const frame = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (run) => frame((t) => {
    seen.frames += 1;
    run(t);
  });

  // Listeners on the window, the document and <html>, as long as they are on. Once-only ones clean
  // up after themselves and are left out.
  const { addEventListener: add, removeEventListener: remove } = EventTarget.prototype;
  const watched = (target) => target === window || target === document || target === document.documentElement;
  const same = (e, target, type, listener, capture) => e.on && e.target === target && e.type === type && e.listener === listener && e.capture === capture;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    add.call(this, type, listener, options);
    if (!listener || !watched(this)) return;
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture), signal = options?.signal;
    if (options?.once || signal?.aborted || seen.listeners.some((e) => same(e, this, type, listener, capture))) return;
    const entry = { target: this, type, listener, capture, on: true };
    seen.listeners.push(entry);
    signal?.addEventListener('abort', () => (entry.on = false), { once: true });
  };
  EventTarget.prototype.removeEventListener = function (type, listener, options) {
    remove.call(this, type, listener, options);
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    for (const e of seen.listeners) if (same(e, this, type, listener, capture)) e.on = false;
  };
};

/**
 * Safari counts WebGL that was let go against its sixteen until the memory is collected, and then
 * throws the oldest away itself, with these two lines. Only contexts of pages left behind are that old.
 */
const RECYCLED = /^(There are too many active WebGL contexts on this page, the oldest context will be lost\.|WebGL: INVALID_OPERATION: loseContext: context already lost)$/;

const run = async ([name, engine]) => {
  // Chromium's full build draws with the graphics chip; its small headless one does not. Firefox wants a home it can write to.
  const browser = await engine.launch(name === 'chromium' ? { channel: 'chromium' } : name === 'firefox' ? { env: { ...process.env, CFFIXED_USER_HOME: mkdtempSync(join(tmpdir(), 'qz-ff-')) } } : {});
  const lines = [];
  const check = (what, ok, extra = '') => {
    lines.push(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${what}${extra !== '' ? ` — ${extra}` : ''}`);
    if (!ok) failures += 1;
  };
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(watch);
  const page = await context.newPage(), errors = [];
  let recycled = 0;
  page.on('pageerror', (e) => errors.push(`${new URL(page.url()).pathname}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (name === 'webkit' && RECYCLED.test(m.text())) recycled += 1;
    else errors.push(`${new URL(page.url()).pathname}: ${m.text()}`);
  });

  const look = () => page.evaluate((key) => {
    const { seen } = window, root = document.documentElement, k = document.querySelector(key);
    return {
      id: seen.id, visit: seen.visit, loads: seen.loads, path: location.pathname, speakers: seen.speakers.length, running: seen.speakers.every((s) => s.state === 'running'), starts: seen.starts,
      music: k?.dataset.state, pressed: k?.getAttribute('aria-pressed'), shown: Boolean(k && !k.hidden), beat: root.hasAttribute('data-music'),
      theme: root.dataset.theme, themeKey: document.getElementById('theme-toggle')?.getAttribute('aria-pressed'),
      // WebGL of a page that was left must be gone.
      kept: seen.gl.filter((g) => g.visit < seen.visit && !g.gl.isContextLost()).map((g) => g.path),
      // And WebGL on the page must not be: no drawing in view may have lost its context.
      dropped: seen.gl.filter((g) => g.visit === seen.visit && g.gl.isContextLost() && g.canvas.isConnected).length,
      listeners: seen.listeners.filter((e) => e.on).map((e) => `${e.target === window ? 'window' : e.target === document ? 'document' : 'html'} ${e.type}: ${String(e.listener).replace(/\s+/g, ' ').slice(0, 90)}`),
    };
  }, KEY);

  /** Over a link of the page if there is one, else over one put there, as a click on it. */
  const follow = async (path) => {
    const before = await page.evaluate(() => window.seen.loads);
    const link = page.locator(`a[href="${path}"]:visible`).first();
    if (await link.count()) await link.click();
    else {
      await page.evaluate((to) => {
        const a = Object.assign(document.createElement('a'), { href: to, textContent: 'go' });
        document.body.append(a);
        a.click();
      }, path);
    }
    await page.waitForFunction(([to, n]) => location.pathname === to && window.seen.loads > n, [path, before], { timeout: 15000 });
  };
  /** A drawing on the page is up: by itself where that is cheap, otherwise by its start key. */
  const live = async (path) => {
    const host = path === '/' ? '[data-scene]' : '[data-view]';
    if (!(await page.locator(host).count())) return null;
    const start = page.locator('[data-start]:visible');
    if (await start.count()) await start.click();
    // Home keeps its still where the drawing would cost too much, so it is not waited for long.
    return page.waitForFunction((h) => document.querySelector(h)?.classList.contains('is-live'), host, { timeout: path === '/' ? 6000 : 20000 }).then(() => true, () => false);
  };
  /** Frames asked for in a second on a page that draws nothing. */
  const frames = async () => {
    const a = await page.evaluate(() => window.seen.frames);
    await page.waitForTimeout(1000);
    return (await page.evaluate(() => window.seen.frames)) - a;
  };

  await page.goto(`${base}?intro=off`, { waitUntil: 'load' });
  const first = await look();
  await page.click(KEY);
  await page.waitForFunction((key) => document.querySelector(key)?.dataset.state === 'on', KEY, { timeout: 10000 });
  await page.click('#theme-toggle');
  // The theme changes inside its transition, a frame later.
  const dark = await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark', null, { timeout: 5000 }).then(() => true, () => false);
  check('the music and the dark theme are on', dark && (await look()).music === 'on');
  await live('/');

  const rounds = [];
  for (const round of [1, 2]) {
    const wrong = [], kept = [], idle = [];
    for (const path of round === 1 ? ROUND.slice(1) : ROUND) {
      await follow(path);
      const up = await live(path), now = await look();
      if (now.id !== first.id) wrong.push(`${path}: a new document`);
      if (now.music !== 'on' || now.pressed !== 'true' || !now.shown || !now.beat || !now.running) wrong.push(`${path}: music ${now.music}, pressed ${now.pressed}, shown ${now.shown}, beat ${now.beat}, speaker running ${now.running}`);
      if (now.theme !== 'dark' || now.themeKey !== 'true') wrong.push(`${path}: theme ${now.theme}, key ${now.themeKey}`);
      if (up === false && path !== '/') idle.push(path);
      if (now.dropped) wrong.push(`${path}: ${now.dropped} drawing(s) lost their WebGL`);
      kept.push(...now.kept.map((p) => `${p} (seen on ${path})`));
    }
    const still = await frames(), end = await look();
    rounds.push(end);
    check(`round ${round}: one document, the music and the theme on every page`, wrong.length === 0, wrong.join('; '));
    check(`round ${round}: every drawing comes alive again`, idle.length === 0, idle.join(', '));
    check(`round ${round}: a page left behind has let go of its WebGL`, kept.length === 0, [...new Set(kept)].join(', '));
    check(`round ${round}: nothing draws on a page without drawings`, still <= 2, `${still} frames in a second`);
  }
  check('the music was started once, on one speaker', rounds[1].starts === 1 && rounds[1].speakers === 1, `${rounds[1].starts} starts, ${rounds[1].speakers} speakers`);
  const tally = (list) => list.reduce((m, l) => m.set(l, (m.get(l) ?? 0) + 1), new Map());
  const was = tally(rounds[0].listeners), more = [...tally(rounds[1].listeners)].filter(([l, n]) => n > (was.get(l) ?? 0)).map(([l, n]) => `${n - (was.get(l) ?? 0)} more ${l}`);
  check('no listeners pile up from round to round', rounds[0].listeners.length === rounds[1].listeners.length, `${rounds[0].listeners.length} then ${rounds[1].listeners.length}${more.length ? `: ${more.join(' | ')}` : ''}`);

  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/projects/');
  const back = await look();
  check('back is in place too', back.id === first.id && back.music === 'on' && back.theme === 'dark');

  await follow('/zh/projects/');
  const zh = await look(), lang = await page.evaluate(() => document.documentElement.lang);
  check('a language switch is in place too', zh.id === first.id && zh.music === 'on' && lang.startsWith('zh'), lang);
  await follow('/projects/');

  // The opening comes once in a visit. This one came in by ?intro=off, so it has not been seen yet.
  await page.reload({ waitUntil: 'load' });
  const shown = await page.isVisible('#qz-intro');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('qz-intro'), null, { timeout: 3000 }).catch(() => {});
  await page.reload({ waitUntil: 'load' });
  check('the opening comes once in a visit', shown && !(await page.isVisible('#qz-intro')));
  check('no errors', errors.length === 0, [...errors.slice(0, 6), ...(recycled ? [`Safari threw away ${recycled / 2} contexts let go before`] : [])].join(' | '));
  await browser.close();
  console.log(lines.join('\n'));
};

for (const entry of engines) await run(entry);
console.log(`\nNavigation checks: ${failures ? `${failures} failed` : 'all passed'}.`);
process.exitCode = failures ? 1 : 0;
