import { chromium, firefox, webkit } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { PAGES, href } from '../src/explore/pages.ts';
import { CR, FIGURES, LETTERS, LF, SIGNS, SPACE, Typist, codebook, plain as signs } from '../src/explore/teleprinter/code.ts';

// The Explore pages. Each one must come alive on a wide screen and on a phone, wait for the
// reader when motion is reduced, and still make sense without scripts. Then its controls are used.
//
// BASE_URL=http://127.0.0.1:4322/ npm run test:explore [-- page page …]
// BROWSER=webkit or BROWSER=firefox for the other engines.
const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const engine = process.env.BROWSER || 'chromium';
const LANES = 4;
const ffHome = '/tmp/ffuser-explore';
await mkdir(ffHome, { recursive: true });

// Chromium's full build draws with the graphics chip; its small headless one does not.
const browser = await { chromium, firefox, webkit }[engine].launch({
  chromium: { channel: 'chromium' },
  firefox: { env: { ...process.env, CFFIXED_USER_HOME: ffHome } },
  webkit: {},
}[engine]);

let failures = 0;
let passed = 0;
function check(name, ok, extra = '') {
  if (ok) passed++;
  else failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra !== '' ? ` — ${extra}` : ''}`);
}

async function open(path, options = {}) {
  const { isMobile, ...rest } = options;
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
    ...rest,
    ...(isMobile && engine !== 'firefox' ? { isMobile } : {}),
  });
  const page = await context.newPage();
  const log = [];
  page.on('console', (msg) => { if (msg.type() === 'error') log.push(msg.text()); });
  page.on('pageerror', (err) => log.push(String(err)));
  page.on('requestfailed', (req) => log.push(`${req.url()} ${req.failure()?.errorText ?? ''}`));
  await page.goto(new URL(`${path}?intro=off`, base).href, { waitUntil: 'load' });
  return { page, log, close: () => context.close() };
}

/** Waits until `test` holds in the page. Resolves to whether it did. */
const until = (page, test, arg, timeout = 15000) => page.waitForFunction(test, arg, { timeout, polling: 60 }).then(() => true, () => false);
const isLive = () => document.querySelector('[data-view]').classList.contains('is-live');
const live = (page) => until(page, isLive, null, 30000);
const noScrollSideways = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const value = (page, selector) => page.locator(selector).inputValue();
async function slide(page, selector, to) {
  await page.locator(selector).evaluate((el, v) => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, String(to));
}

/** The teleprinter's tape, read by its holes alone. */
async function tape() {
  const book = codebook(await readFile(new URL('../public/explore/telegraph.txt', import.meta.url), 'utf8')), sent = 'Hello, 珠海 2026!';
  const read = (work) => {
    const typist = new Typist(36), beats = [];
    work(typist, beats);
    let figures = false, text = '';
    for (const { code } of typist.turn(beats)) {
      if (code === FIGURES || code === LETTERS) figures = code === FIGURES;
      else text += { [CR]: '<', [LF]: '=', [SPACE]: ' ' }[code] ?? SIGNS[code + (figures ? 32 : 0)];
    }
    return text;
  };
  const whole = read((typist, beats) => typist.write(signs(sent), beats, book)), typed = read((typist, beats) => [...sent].forEach((c) => typist.stroke(c === ' ' ? c : signs(c), beats, book)));
  // A line with characters in it leaves a line free for them.
  check('teleprinter: the holes read back as the text', whole === 'HELLO, 3796 3189 2026.<==', whole);
  check('teleprinter: also when it was typed sign by sign', typed === whole, typed);
}

/** Under a page stands its part of the résumé: entries that lead into the hangar, behind doors that open. */
const hangar = await (await fetch(new URL(href('hangar'), base))).text();
async function record(page, id) {
  const cabins = await page.locator('.record a[href*="/hangar/#"]').evaluateAll((links) => [...new Set(links.map((a) => a.hash.slice(1)))]);
  for (const door of await page.locator('[data-door]').all()) await door.scrollIntoViewIfNeeded();
  const open = await until(page, () => !document.querySelector('[data-door].is-shut'), null, 4000);
  check(`${id}: its part of the résumé leads into the hangar`, cabins.length > 0 && cabins.every((c) => hangar.includes(`name="cabin" value="${c}"`)) && open, `${cabins.join(' ')}${open ? '' : ', a door stays shut'}`);
}

/** A switch that keeps its name must look on or off, also while the pointer is still on it. */
async function switches(page, id) {
  const keys = await page.locator('.stage-key[aria-pressed]:not(:has(.when-off)):visible').all(), alike = [];
  for (const key of keys) {
    await key.hover();
    const color = (on) => key.evaluate(async (el, next) => {
      const was = el.getAttribute('aria-pressed');
      el.setAttribute('aria-pressed', next);
      // With reduced motion the colour is there after a frame or two.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
      const now = getComputedStyle(el).backgroundColor;
      el.setAttribute('aria-pressed', was);
      return now;
    }, String(on));
    if ((await color(true)) === (await color(false))) alike.push((await key.textContent()).trim());
  }
  if (keys.length) check(`${id}: its switches show whether they are on`, !alike.length, alike.join(', '));
}

/** Every option of a choice can be picked and left again. Each is pressed where it stands, there and
    back, so nothing may lie over it, whatever is chosen. */
async function choices(page, id, press) {
  const names = await page.locator('main input[type="radio"]').evaluateAll((all) => [...new Set(all.map((input) => input.name))]), stuck = [];
  for (const name of names) {
    const options = await page.locator(`main label:visible:has([name="${name}"])`).all();
    for (const option of [...options, ...options.toReversed()]) {
      const input = option.locator('input');
      const picked = await option[press]({ timeout: 3000 }).then(() => input.isChecked(), () => false);
      if (!picked) stuck.push(`${name} ${await input.inputValue()}`);
    }
  }
  if (names.length) check(`${id}: every choice can be made and changed${press === 'tap' ? ' on a phone' : ''}`, !stuck.length, stuck.join(', '));
}

/** What a reader would do first on each page. Nothing here is forced: a key that is covered fails. */
const use = {
  async hub(page) {
    const lit = (id, timeout) => until(page, (v) => document.querySelector('.hub-row.is-current')?.dataset.page === v, id, timeout);
    check('hub: the tour reaches the first page', await lit(PAGES[0].id));
    await page.hover('.hub-row[data-page="line"]');
    check('hub: pointing at a name shows its model', await lit('line', 2000));
    await page.mouse.move(1300, 110);
    await page.focus('.hub-row[data-page="digits"]');
    check('hub: so does the keyboard', await lit('digits', 2000));
    await page.keyboard.press('Enter');
    check('hub: and it opens the page', await page.waitForURL(/\/explore\/digits\//, { timeout: 8000 }).then(() => true, () => false));
  },
  async hangar(page) {
    const note = (id) => until(page, (v) => [...document.querySelectorAll('.hangar-note')].filter((n) => getComputedStyle(n).visibility === 'visible').map((n) => n.dataset.for).join() === v, id);
    const label = (i) => page.locator('[data-berth]').nth(i);
    await page.click('.hangar-keys label:has([value="line"])');
    check('hangar: a key opens a cabin of the résumé', (await note('line')) && page.url().endsWith('#line') && (await page.locator('[data-for="line"] li').count()) > 1);
    await page.click('.hangar-paints label:has([value="polymetal"])');
    check('hangar: a paint says its name', (await page.textContent('[data-paint]')) === 'Polymetal Grey');
    await page.click('[data-above]');
    check('hangar: from above the cabins are named', await until(page, () => document.querySelector('[data-above]').getAttribute('aria-pressed') === 'true' && document.querySelectorAll('[data-berth]:not(.is-off)').length === 6));
    await label(5).locator('button').click();
    check('hangar: a name leads into its cabin', (await note('lab')) && (await until(page, () => document.querySelector('[data-above]').getAttribute('aria-pressed') === 'false' && location.hash === '#lab')));
    await page.focus('.hangar-keys [value="lab"]');
    await page.keyboard.press('ArrowLeft');
    check('hangar: so do the arrow keys', await note('class'));
    // Back on the table the car opens: the hood on the names of what is under it, and on the engine's figures
    await page.click('.hangar-keys label:has([value="car"])');
    await page.click('[data-open="hood"]');
    check('hangar: the hood opens on the names under it', await until(page, () => document.querySelectorAll('[data-under]:not(.is-off)').length >= 5));
    check('hangar: and on the engine figures', await page.locator('.hangar-figures.is-engine').isVisible());
    await page.click('[data-open="doors"]');
    check('hangar: the doors take the camera from them', await until(page, () => !document.querySelector('[data-under]:not(.is-off)')));
    await page.click('.hangar-keys label:has([value="mill"])');
    check('hangar: a cabin shuts everything', await until(page, () => [...document.querySelectorAll('[data-open]')].every((o) => o.getAttribute('aria-pressed') === 'false') && getComputedStyle(document.querySelector('.hangar-open')).visibility === 'hidden'));
  },
  async campus(page) {
    await page.click('[data-stop="zhuhai"]');
    check('campus: the lap turns to 2023', await until(page, () => document.querySelector('[data-year]').textContent === '2023'));
    check('campus: the note goes with it', await until(page, () => document.querySelector('[data-note].is-shown').dataset.note === 'zhuhai'));
    check('campus: a line points to Zhuhai', await until(page, () => !document.querySelector('[data-away="zhuhai"]').classList.contains('is-off')));
    const before = Number(await value(page, '[data-month]'));
    await page.click('[data-play]');
    check('campus: the lap runs', await until(page, (m) => document.querySelector('[data-month]').valueAsNumber !== m, before));
  },
  async earth(page) {
    const hot = () => page.locator('.mark.is-hot:not(.is-off)').evaluateAll((marks) => marks.map((m) => m.dataset.place).sort().join());
    await page.click('[data-route="10"]');
    check('earth: a route can be picked', (await page.getAttribute('[data-route="10"]', 'aria-pressed')) === 'true');
    check('earth: the earth turns to name its two places', await until(page, () => [...document.querySelectorAll('.mark.is-hot:not(.is-off)')].map((m) => m.dataset.place).sort().join() === 'bangkok,zhuhai'), await hot());
    await page.click('[data-home]');
    check('earth: and all of them come back', await until(page, () => !document.querySelector('[data-route][aria-pressed="true"], .mark.is-hot') && document.querySelectorAll('.mark:not(.is-off)').length >= 8), await hot());
  },
  async coasts(page) {
    const at = () => page.locator('[data-push]').evaluate((el) => el.valueAsNumber);
    await page.click('[data-to="0"]');
    check('coasts: the gantry goes to Victoria', await until(page, () => document.querySelector('[data-push]').valueAsNumber < 0.6 && /^4[89]°N$/.test(document.querySelector('[data-lat]').textContent)), await at());
    await page.click('[data-to="100"]');
    check('coasts: and back to Zhuhai', await until(page, () => document.querySelector('[data-push]').valueAsNumber > 99.4 && document.querySelector('[data-lat]').textContent === '22°N'), await at());
    await slide(page, '[data-water]', -120);
    const reading = await page.textContent('.coasts-water output');
    check('coasts: the water can fall', /120/.test(reading), reading);
  },
  async bridge(page) {
    const km = () => page.locator('[data-km]').evaluate((el) => el.valueAsNumber);
    await page.click('[data-stop="tunnel"]');
    check('bridge: a stop shows its note', await until(page, () => document.querySelector('[data-note].is-shown').dataset.note === 'tunnel'), `${await km()} km`);
    await until(page, () => Math.abs(document.querySelector('[data-km]').valueAsNumber - Number(document.querySelector('[data-stop="tunnel"]').dataset.at)) < 0.2);
    const from = await km();
    await page.click('[data-ride]');
    check('bridge: the coach drives on', await until(page, (v) => document.querySelector('[data-km]').valueAsNumber > v + 0.3, from), `${from} → ${await km()} km`);
  },
  async machines(page) {
    const note = (id) => until(page, (v) => [...document.querySelectorAll('.machines-note')].find((n) => getComputedStyle(n).visibility === 'visible')?.dataset.for === v, id);
    await page.locator('.pick').nth(2).click();
    check('machines: a key changes the machine', (await note('card')) && page.url().endsWith('#card'));
    await page.click('[data-apart]');
    check('machines: taken apart, its parts are named', await until(page, () => {
      const on = [...document.querySelectorAll('.mark:not(.is-off)')];
      return on.length > 4 && on.every((m) => m.dataset.mark.startsWith('card-'));
    }));
  },
  async network(page) {
    const says = (word, timeout) => until(page, (w) => !document.querySelector(`[data-word="${w}"]`).hidden, word, timeout);
    check('network: it starts quiet', await says('quiet'));
    await page.click('[data-flood]');
    check('network: a flood is named', await says('flood', 4000));
    await page.click('[data-guard]');
    check('network: the guard catches it', await says('caught', 25000), await page.textContent('[data-word="caught"]'));
    check('network: and shuts out the three that flood', (await page.locator('.net-node.is-shut').count()) === 3);
  },
  async line(page) {
    const total = () => page.textContent('[data-total]');
    const start = await total();
    for (const id of ['reels', 'list', 'mask', 'program']) await page.click(`label:has([data-early][value="${id}"])`);
    check('line: work done early makes the stop shorter', start === '40' && (await total()) === '15', `${start} → ${await total()} minutes`);
    const says = (word) => until(page, (w) => !document.querySelector(`[data-say="${w}"]`).hidden, word, 60000);
    await page.click('[data-change]');
    check('line: the changeover begins', await says('ahead'));
    check('line: and ends after what the plan says', (await says('done')) && (await page.textContent('[data-took]')) === '15', `${await page.textContent('[data-took]')} minutes`);
  },
  async digits(page) {
    // Every digit is bent by chance. A four ends up like a nine 6 times in 1,000, a three never did in 5,000.
    await page.click('[data-write="3"]');
    check('digits: the drawing is sorted', await until(page, () => !document.querySelector('[data-say="sort"]').hidden, null, 8000));
    check('digits: a three is a three', (await until(page, () => !document.querySelector('[data-say="done"]').hidden, null, 25000)) && (await page.textContent('[data-best]')) === '3');
    const votes = await page.locator('[data-vote] span').allTextContents();
    check('digits: the votes add up', votes.reduce((sum, v) => sum + Number(v), 0) === 15, votes.join(' '));
  },
  async posters(page) {
    await page.click('.peg:has([value="ring"])');
    check('posters: a key brings a poster', await until(page, () => location.hash === '#ring' && [...document.querySelectorAll('.posters-note')].find((n) => getComputedStyle(n).visibility === 'visible')?.dataset.for === 'ring'));
    await page.focus('[data-tune="ring"]');
    await page.keyboard.press('End');
    const reading = await page.textContent('.range[data-for="ring"] output');
    check('posters: its slider reads the lap', /1,933/.test(reading), reading);
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.click('[data-save]')]);
    check('posters: and it can be saved', /\.png$/.test(file.suggestedFilename()) && (await file.failure()) === null, file.suggestedFilename());
  },
  async scenes(page) {
    await page.click('.finder-strip label:has([value="bridge"])');
    check('scenes: the camera goes to the bridge', await until(page, () => {
      const view = document.querySelector('[data-view]');
      return location.hash === '#bridge' && view.classList.contains('is-live') && !view.classList.contains('is-dark') && document.querySelector('[data-iris]').hidden;
    }, null, 30000));
    await page.click('[data-release]');
    check('scenes: it takes a picture', await until(page, () => {
      const img = document.querySelector('[data-prints] li:not([hidden]) img');
      return Boolean(img?.src.startsWith('blob:') && img.naturalWidth >= 1200);
    }, null, 15000));
  },
  async teleprinter(page) {
    await tape();
    const on = (number) => until(page, (v) => { const row = document.querySelector('.tele-posts .is-on'); return row?.dataset.post === v && Number(row.style.getPropertyValue('--done')) > 0.05; }, number);
    const [newest, second] = await page.locator('[data-post]').evaluateAll((rows) => rows.map((row) => row.dataset.post));
    check('teleprinter: the newest post comes in by itself', await on(newest));
    await page.click('[data-post="CV"] [data-print]');
    check('teleprinter: the résumé can be printed', await on('CV'));
    await page.click(`[data-post="${second}"] [data-print]`);
    check('teleprinter: a key prints another one', (await on(second)) && (await page.textContent('[data-figure]')) === second);
    await page.click('[data-look="tape"]');
    await page.fill('[data-text]', 'HELLO');
    await page.press('[data-text]', 'Enter');
    check('teleprinter: a new line empties the field', (await value(page, '[data-text]')) === '' && (await page.getAttribute('[data-look="tape"]', 'aria-pressed')) === 'true');
    // Titles with Chinese characters wait for the book of numbers first.
    await page.goto(new URL('/zh/explore/teleprinter/?intro=off', base).href);
    check('teleprinter: and so does a Chinese title', await on(newest));
  },
};

async function look(id) {
  const path = id === 'hub' ? '/explore/' : href(id);

  const wide = await open(path);
  check(`${id}: the live view starts`, await live(wide.page));
  check(`${id}: nothing sticks out`, await noScrollSideways(wide.page));
  await use[id](wide.page).catch((error) => check(`${id}: its controls`, false, error.message.split('\n')[0]));
  check(`${id}: no errors`, wide.log.length === 0, wide.log.slice(0, 2).join(' | '));
  await wide.close();

  const phone = await open(path, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  check(`${id}: live on a phone`, (await live(phone.page)) && (await noScrollSideways(phone.page)) && phone.log.length === 0, phone.log.slice(0, 2).join(' | '));
  await choices(phone.page, id, 'tap');
  if (id !== 'hub' && id !== 'hangar') await record(phone.page, id);
  await phone.close();

  // With reduced motion the still stays until the reader asks for more.
  const calm = await open(path, { reducedMotion: 'reduce' });
  const offered = await calm.page.locator('[data-start]').waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
  const waited = !(await calm.page.evaluate(isLive));
  if (offered) await calm.page.click('[data-start]');
  check(`${id}: reduced motion waits for a press`, offered && waited && (await live(calm.page)));
  await switches(calm.page, id);
  await choices(calm.page, id, 'click');
  await calm.close();

  const plain = await open(path, { javaScriptEnabled: false });
  const still = await plain.page.locator('.stage-still').first().evaluate((el) => getComputedStyle(el).backgroundImage);
  const dead = await plain.page.locator('.needs-script :is(button, input):visible, .needs-script:is(button, input):visible').count();
  check(`${id}: without scripts there is a picture and no dead key`, still.includes('/explore/') && dead === 0 && (await plain.page.locator('h1').isVisible()), `${dead} dead`);
  await plain.close();
}

const all = ['hub', ...PAGES.map((page) => page.id)];
const wanted = process.argv.slice(2);
const queue = wanted.length ? [...wanted] : [...all];
try {
  await Promise.all(Array.from({ length: LANES }, async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      await look(id).catch((error) => check(`${id}: could be checked`, false, error.message.split('\n')[0]));
    }
  }));
} finally {
  await browser.close();
}

console.log(`\nExplore pages in ${engine}: ${failures ? `${failures} failure(s)` : `all ${passed} checks passed`}.`);
process.exitCode = failures ? 1 : 0;
