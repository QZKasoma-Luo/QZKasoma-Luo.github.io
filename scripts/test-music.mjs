// `npm run test:music`: the music, in three browsers. It checks that nothing is loaded before the
// first click (site.yaml, music: click), which on a first visit is the one that starts the opening;
// that the music is where the clock is, that the loop has no seam, that it goes on over a link to the
// next page, that the choice is kept, and that a page nobody sees is quiet. The other setting, key,
// is tried too. The tests themselves make no sound.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const only = process.argv.slice(2);
const engines = Object.entries({ chromium, webkit, firefox }).filter(([name]) => !only.length || only.includes(name));
const KEY = '[data-music-key]', FILE = '**/music/countdown.mp3';
let failures = 0;

/** Runs in the page before anything else: keeps a list of what was played, and closes the speaker. */
const watch = () => {
  const heard = (window.heard = { starts: [], contexts: [] });
  const { connect } = AudioNode.prototype, { start } = AudioBufferSourceNode.prototype, quiet = new WeakMap();
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to !== this.context.destination) return connect.call(this, to, ...rest);
    if (!quiet.has(this.context)) {
      const gain = new GainNode(this.context, { gain: 0 });
      connect.call(gain, to);
      quiet.set(this.context, gain);
      heard.contexts.push(this.context);
    }
    return connect.call(this, quiet.get(this.context), ...rest);
  };
  AudioBufferSourceNode.prototype.start = function (when, offset) {
    const { context: ctx, buffer, loopStart, loopEnd } = this;
    heard.starts.push({ clock: Date.now() / 1000 + when - ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || 0), offset, buffer, loopStart, loopEnd });
    return start.call(this, when, offset);
  };
};
/** How far the last start was from the second of the clock. */
const off = (page) =>
  page.evaluate(() => {
    const s = window.heard.starts.at(-1), d = (((s.offset - s.loopStart - s.clock) % 60) + 90) % 60;
    return Math.abs(d - 30);
  });
const state = (page, wanted, timeout = 10000) => page.waitForFunction(([key, list]) => list.includes(document.querySelector(key)?.dataset.state), [KEY, [wanted].flat()], { timeout }).then(() => true, () => false);
const now = (page) => page.getAttribute(KEY, 'data-state');
const speaker = (page, wanted) => page.waitForFunction((s) => window.heard.contexts.length && window.heard.contexts.every((c) => c.state === s), wanted, { timeout: 4000 }).then(() => true, () => false);
/** Tells the page that it is hidden, or in view again. */
const hide = (page, hidden) =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

const run = async ([name, engine]) => {
  // Firefox wants a home it can write to.
  const browser = await engine.launch(name === 'firefox' ? { env: { ...process.env, CFFIXED_USER_HOME: mkdtempSync(join(tmpdir(), 'qz-ff-')) } } : {}), lines = [];
  const check = (what, ok, extra = '') => {
    lines.push(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${what}${extra !== '' ? ` — ${extra}` : ''}`);
    if (!ok) failures += 1;
  };
  /** `start` stands for the setting in site.yaml, written into every page that comes. */
  const visit = async ({ start, ...options } = {}) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options }), page = await context.newPage(), loads = [], errors = [];
    await context.addInitScript(watch);
    if (start)
      await page.route('**/*', async (route) => {
        if (route.request().resourceType() !== 'document') return route.fallback();
        const answer = await route.fetch(), body = await answer.text();
        return route.fulfill({ response: answer, body: body.replace(/data-music-key="\w+"/, `data-music-key="${start}"`) });
      });
    page.on('request', (r) => r.url().endsWith('.mp3') && loads.push(r.url()));
    page.on('pageerror', (e) => errors.push(String(e)));
    return { context, page, loads, errors, go: (path = '') => page.goto(`${base}${path}?intro=off`, { waitUntil: 'load' }) };
  };

  {
    const { context, page, loads, errors, go } = await visit();
    await go();
    check('the key is there and off', (await page.isVisible(KEY)) && (await page.getAttribute(KEY, 'aria-pressed')) === 'false');
    // Who has not asked for music may be listening to a screen reader: the keyboard does not start it.
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
    check('nothing is loaded before a click, and a key starts nothing', loads.length === 0 && (await now(page)) === 'off');
    await page.mouse.click(700, 500);
    check('the first click starts the music', await state(page, 'on'));
    check('it is pressed', (await page.getAttribute(KEY, 'aria-pressed')) === 'true' && (await page.evaluate(() => document.documentElement.hasAttribute('data-music'))));
    const late = await off(page);
    check('the music is at the second of the clock', late < 0.1, `${(late * 1000).toFixed(0)} ms off`);
    const loop = await page.evaluate(() => {
      const { buffer, loopStart, loopEnd } = window.heard.starts[0], x = buffer.getChannelData(0), rate = buffer.sampleRate, n = Math.round(rate), a = Math.round(loopStart * rate), b = Math.round(loopEnd * rate);
      let same = 0, differ = 0, steps = 0;
      for (let i = -n; i < n; i += 1) {
        same += x[a + i] ** 2;
        differ += (x[a + i] - x[b + i]) ** 2;
        if (Math.abs(i) < n / 50) steps = Math.max(steps, Math.abs(x[b + i] - x[b + i - 1]));
      }
      // The hit stands at the full minute: look for the loudest rise around it.
      const step = Math.round(rate / 200), power = (at) => x.subarray(at, at + step).reduce((s, v) => s + v * v, 1e-6);
      let hit = 0, best = 0;
      for (let i = -20; i < 20; i += 1) {
        const rise = power(a + i * step) / power(a + (i - 1) * step);
        if (rise > best) [best, hit] = [rise, i * 5];
      }
      return { long: loopEnd - loopStart, alike: 10 * Math.log10(differ / same), jump: Math.abs(x[a] - x[b - 1]) / steps, hit, spare: buffer.duration - loopEnd };
    });
    // Both ends are the same music, coded twice; what the coding adds must not show at the join.
    check('the loop is one minute without a seam', loop.long === 60 && loop.spare > 1 && loop.alike < -12 && loop.jump < 1.2, `${loop.alike.toFixed(0)} dB apart, the join is ${loop.jump.toFixed(2)} of the steps around it`);
    check('the hit stands at the full minute', Math.abs(loop.hit) <= 60, `${loop.hit} ms`);

    await hide(page, true);
    check('a hidden page is quiet', await speaker(page, 'suspended'));
    await page.waitForTimeout(700);
    await hide(page, false);
    check('in view again it plays, at the right second', (await speaker(page, 'running')) && (await state(page, 'on')) && (await off(page)) < 0.1 && (await page.evaluate(() => window.heard.starts.length)) === 2);

    // Pages change in place (src/lib/page.ts): the music does not stop for the next one.
    const started = await page.evaluate(() => window.heard.starts.length);
    await page.click('.nav-links a[href="/blog/"]');
    await page.waitForFunction(() => location.pathname === '/blog/' && document.getElementById('blog-empty'));
    check('the next page goes on without a break', (await state(page, 'on', 1000)) && (await speaker(page, 'running')) && (await page.evaluate(() => window.heard.starts.length)) === started && (await off(page)) < 0.1);
    await page.click(KEY);
    check('the key stops it', (await state(page, 'off')) && (await speaker(page, 'suspended')) && (await page.getAttribute(KEY, 'aria-pressed')) === 'false');
    const before = loads.length;
    await page.reload();
    await page.mouse.click(700, 500);
    await page.waitForTimeout(400);
    check('it stays off', loads.length === before && (await now(page)) === 'off');

    await page.click(KEY);
    await state(page, 'on');
    await page.evaluate(() => localStorage.setItem('music', 'off'));
    await hide(page, true);
    await hide(page, false);
    check('turned off in another tab, it is off here', await state(page, 'off'));
    check('no errors', errors.length === 0, errors.join(' | '));
    await context.close();
  }
  {
    const { context, page, go } = await visit();
    await page.route(FILE, (route) => route.abort());
    await go('blog/');
    await page.click(KEY);
    check('without the file the key goes back', (await page.waitForTimeout(300), await state(page, 'off')));
    await page.unroute(FILE);
    await page.click(KEY);
    check('and the next press tries again', await state(page, 'on'));
    await context.close();
  }
  {
    // On a first visit the click that starts the opening starts the music too. The file comes while
    // the opening waits, so the music is there with the click.
    const { context, page, loads } = await visit();
    let pressed = 0;
    const opening = async (before = async () => {}) => {
      await page.goto(base, { waitUntil: 'load' });
      await page.waitForFunction(() => document.getElementById('qz-intro')?.dataset.state === 'waiting', null, { timeout: 10000 });
      await before();
      pressed = Date.now();
      await page.mouse.click(700, 450);
    };
    // Two seconds after the page has loaded: the page comes first.
    await opening(async () => {
      for (let i = 0; i < 60 && !loads.length; i += 1) await page.waitForTimeout(100);
      await page.waitForTimeout(300);
      check('the file comes while the opening waits', loads.length === 1, `${loads.length} loads`);
    });
    check('the click that starts the opening starts the music at once', (await state(page, 'on', 3000)) && Date.now() - pressed < 2500, `${Date.now() - pressed} ms`);
    await page.waitForFunction(() => !document.getElementById('qz-intro'), null, { timeout: 10000 });
    await page.click(KEY);
    await state(page, 'off');
    // A new visit, by somebody who turned it off before.
    await page.evaluate(() => sessionStorage.clear());
    const before = loads.length;
    await opening();
    await page.waitForFunction(() => !document.getElementById('qz-intro'), null, { timeout: 10000 });
    await page.waitForTimeout(400);
    check('who turned it off is not played to the next time, nor sent the file', loads.length === before && (await now(page)) === 'off');
    await context.close();
  }
  {
    // The other setting in site.yaml: only the key starts it.
    const { context, page, loads, go } = await visit({ start: 'key' });
    await go();
    await page.mouse.click(700, 500);
    await page.waitForTimeout(400);
    check('start: key — a click on the page starts nothing and loads nothing', loads.length === 0 && (await now(page)) === 'off');
    await page.click(KEY);
    check('start: key — the key does', await state(page, 'on'));
    await context.close();
  }
  {
    const { context, page, go } = await visit({ reducedMotion: 'reduce' });
    await page.clock.setSystemTime(new Date('2026-01-01T08:00:53Z'));
    await go('blog/');
    await page.click(KEY);
    await state(page, 'on');
    const digits = Number(await page.textContent(`${KEY} b`));
    check('the last ten seconds are counted', digits >= 4 && digits <= 7, String(digits));
    check('less motion: no line runs along the header', (await page.evaluate(() => getComputedStyle(document.querySelector('.site-header'), '::after').content)) === 'none');
    await context.close();
  }
  await browser.close();
  console.log(lines.join('\n'));
};

await Promise.all(engines.map(run));
console.log(`\nMusic checks: ${failures ? `${failures} failed` : 'all passed'}.`);
process.exitCode = failures ? 1 : 0;
