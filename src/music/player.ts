// The music of the site: one minute that counts down to every full minute of the clock.
//
// The place in the music is the second on the clock. So two visitors hear the same beat, and nothing
// has to be remembered but on or off. Pages change in place (src/lib/page.ts): the music plays on,
// and the key of every new page is handed to it.

/** The file holds this much more than the minute at both ends (scripts/render-music.mjs). */
const LEAD = 2;
const MINUTE = 60;
const FILE = '/music/countdown.mp3';
/** Music to read by, not to talk over. */
const LOUD = 0.6;

type State = 'off' | 'loading' | 'waiting' | 'on';

const second = () => (Date.now() / 1000) % MINUTE;

/** On or off: pressed on the key, kept for good, or begun by itself, kept for this visit. */
const choice = {
  get() {
    try {
      return localStorage.getItem('music') ?? sessionStorage.getItem('music');
    } catch {
      return null;
    }
  },
  set(value: 'on' | 'off', pressed: boolean) {
    try {
      (pressed ? localStorage : sessionStorage).setItem('music', value);
    } catch {}
  },
};

/** True once in a visit: then the note on the key hops, so that somebody notices it. */
const first = () => {
  try {
    const seen = sessionStorage.getItem('music-seen');
    sessionStorage.setItem('music-seen', '1');
    return !seen;
  } catch {
    return false;
  }
};

const root = document.documentElement;
/** The key on the page on screen, and the place for the seconds on it. */
let key: HTMLButtonElement | null = null, digits: HTMLElement | null = null;
let ctx: AudioContext | null = null, loading: Promise<void> | null = null, minute: AudioBuffer | null = null;
/** The file, once asked for: by the first wish, or while the opening waits for the click that starts it. */
let file: Promise<ArrayBuffer> | null = null;
let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let wanted = false, state: State = 'off', timer = 0, started = false;
/** Something else plays on this page; the music keeps out of it until the key or the next page. */
let hushed = false;

const show = (next: State) => {
  state = next;
  key?.setAttribute('data-state', next);
  key?.setAttribute('aria-pressed', String(next === 'on' || next === 'loading'));
  root.toggleAttribute('data-music', next === 'on');
  window.clearTimeout(timer);
  if (digits) digits.textContent = '';
  if (next !== 'on') return;
  // Everything that moves with the music starts at the second of the clock too.
  root.style.setProperty('--music-at', `${-second().toFixed(3)}s`);
  count();
};
/** The last ten seconds are counted out on the key. */
const count = () => {
  const left = MINUTE - Math.floor(second());
  if (digits) digits.textContent = left <= 10 ? String(left) : '';
  timer = window.setTimeout(count, 1004 - (Date.now() % 1000));
};

const begin = () => {
  if (!ctx || !minute || playing || !wanted || document.hidden) return;
  const gain = new GainNode(ctx, { gain: 0 }), source = new AudioBufferSourceNode(ctx, { buffer: minute, loop: true, loopStart: LEAD, loopEnd: LEAD + MINUTE });
  source.connect(gain).connect(ctx.destination);
  // A headset plays a good deal later than it is told to, so start that much further on.
  const at = ctx.currentTime + 0.05, late = ctx.outputLatency || ctx.baseLatency || 0;
  source.start(at, LEAD + ((second() + 0.05 + late) % MINUTE));
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(LOUD, at + 0.7);
  playing = { source, gain };
  if (!choice.get()) choice.set('on', false);
  listen(false);
  show('on');
};
/** Out, softly; or at once, when the sound is gone already. */
const rest = (soft = true) => {
  if (!ctx || !playing) return;
  const { source, gain } = playing, now = ctx.currentTime;
  playing = null;
  if (!soft) {
    gain.disconnect();
    source.stop();
    return;
  }
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + 0.35);
  source.stop(now + 0.4);
  source.onended = () => {
    gain.disconnect();
    if (!playing) void ctx?.suspend();
  };
};

// Browsers let a page make a sound only after a click or a key. Until then the music waits.
// Nor does a click on something with a sound of its own start it (data-own-sound: a video).
const onGesture = (event: Event) => {
  if (hushed) return;
  if (event.target instanceof Element && event.target.closest('[data-music-key], [data-own-sound]')) return;
  // Who has not asked for music may be listening to a screen reader: the keyboard does not start it.
  if (event.type === 'keydown' && choice.get() !== 'on') return;
  play();
};
const listen = (on: boolean) => {
  for (const name of ['pointerup', 'touchend', 'click', 'keydown']) {
    window.removeEventListener(name, onGesture, true);
    if (on) window.addEventListener(name, onGesture, true);
  }
};

const open = () => {
  const made = new AudioContext({ latencyHint: 'playback' });
  made.addEventListener('statechange', () => {
    if (!wanted) return;
    if (made.state === 'running') begin();
    else if (playing) {
      // A call or another app has taken the speaker.
      rest(false);
      wait();
    }
  });
  return made;
};
const play = () => {
  wanted = true;
  ctx ??= open();
  void ctx.resume();
  if (!minute) {
    show('loading');
    // While the file is on its way a click may already open the speaker.
    if (ctx.state !== 'running') listen(true);
    loading ??= load(ctx);
  } else if (ctx.state === 'running') begin();
  else wait();
};
const fetchFile = () =>
  (file ??= fetch(FILE).then((answer) => {
    if (!answer.ok) throw new Error(String(answer.status));
    return answer.arrayBuffer();
  }));
const load = async (speaker: AudioContext) => {
  try {
    minute = await speaker.decodeAudioData(await fetchFile());
    if (wanted) play();
  } catch {
    // No music is not a broken page: the key goes back, and the next press tries again.
    file = loading = null;
    stop();
  }
};
const wait = () => {
  show('waiting');
  listen(true);
};
const stop = () => {
  wanted = false;
  listen(false);
  rest();
  show('off');
};

const press = () => {
  hushed = false;
  const on = state === 'off' || state === 'waiting';
  choice.set(on ? 'on' : 'off', true);
  key?.removeAttribute('data-invite');
  if (on) play();
  else stop();
};

/** For a sound of the page's own, such as a video: the music stops, and nothing is remembered. */
export function hush() {
  hushed = true;
  if (wanted || state !== 'off') stop();
}

// A page that nobody sees is quiet. Back in view it does what was chosen last, here or in another tab.
const look = () => {
  if (hushed) return;
  if (document.hidden) return rest();
  const last = choice.get();
  if (last ? last === 'on' : wanted) play();
  else if (wanted) stop();
};

/**
 * Hand the music the key of the page on screen; the first one also starts what was chosen.
 *
 * `start`: with 'key' there is music only after the key was pressed. With 'click' the first click
 * or tap on a page starts it, unless the visitor has turned it off before.
 */
export function music(next: HTMLButtonElement, start: 'key' | 'click') {
  key = next;
  hushed = false;
  digits = next.querySelector('b');
  next.addEventListener('click', press);
  show(state);
  if (started) return;
  started = true;
  document.addEventListener('visibilitychange', look);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) look();
  });
  const last = choice.get();
  if (last === 'on') play();
  else if (!last) {
    if (first()) next.setAttribute('data-invite', '');
    if (start === 'click') listen(true);
    // The opening waits for the click that starts the music too: the file comes meanwhile, so the
    // music is there with that click. Only a while after the page has loaded, for the page comes
    // first; and not where the visitor asked to save data.
    const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const early = () => window.setTimeout(() => void fetchFile().catch(() => (file = null)), 2000);
    if (start === 'click' && root.classList.contains('intro-active') && !save) {
      if (document.readyState === 'complete') early();
      else window.addEventListener('load', early, { once: true });
    }
  }
}
