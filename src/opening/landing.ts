// Where the hangar's arrival (arrival.ts) is started: on every page, once in a visit, for the visitor
// may come to the hangar from any of them.
//
// A visit that starts at the hangar: the opening's own script (src/components/Opening.astro) has put
// the overlay up, waiting, before anything of the page was painted. Here it is handed on.
//
// Coming to the hangar from another page of the site: the pictures are fetched as soon as the link
// is followed, the overlay is put up in the new page before it is swapped in, so that the page itself
// is never seen first, and the arrival starts as soon as it is there. Not with reduced motion, not
// after ?intro=off, and not when it has been seen in this visit.
const SEEN = 'qz-hangar-seen';
const HANGAR = /^\/(?:(?:zh|ja|ko)\/)?explore\/hangar\/?$/;
const off = new URLSearchParams(location.search).get('intro') === 'off';
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

let code: Promise<typeof import('./arrival')> | null = null;
const load = () => (code ??= import('./arrival'));
const seen = () => {
  try {
    return sessionStorage.getItem(SEEN) === '1';
  } catch {
    return true;
  }
};
const wanted = (to: URL) => !off && !calm.matches && !seen() && to.searchParams.get('intro') !== 'off';

type Prepare = Event & { to: URL };
type Swap = Event & { to: URL; newDocument: Document };

const first = document.getElementById('qz-intro');
if (first?.dataset.mode === 'arrival' && first.dataset.state === 'waiting') void load().then((m) => m.arrive(first, { wait: true }));

document.addEventListener('astro:before-preparation', (event) => {
  const { to } = event as Prepare;
  if (HANGAR.test(to.pathname) && wanted(to)) void load().then((m) => m.prepare());
});
document.addEventListener('astro:before-swap', (event) => {
  const { to, newDocument } = event as Swap, next = newDocument.getElementById('qz-intro');
  if (!next || next.dataset.arrival === undefined || !wanted(to)) return;
  next.hidden = false;
  next.dataset.mode = 'arrival';
  next.dataset.state = 'arriving';
  newDocument.documentElement.classList.add('intro-active');
});
document.addEventListener('astro:after-swap', () => {
  const el = document.getElementById('qz-intro');
  if (el?.dataset.mode === 'arrival' && el.dataset.state === 'arriving') void load().then((m) => m.arrive(el, { wait: false }));
});
