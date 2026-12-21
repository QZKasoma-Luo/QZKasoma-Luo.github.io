// One document for the whole visit. Astro's ClientRouter (BaseLayout) swaps the pages in place, so
// the countdown music plays on from page to page.
//
// A module therefore runs once in a visit, not once on every page. What a page starts goes through
// onPage: it starts on every page it belongs to, and it is stopped when the visitor leaves.

type Start = (signal: AbortSignal) => unknown;

/** The page on screen, and the signal that ends it. */
let page = { body: document.body as HTMLElement | null, control: new AbortController() };

document.addEventListener('astro:before-swap', (event) => {
  page.control.abort();
  // The new page's body is the one that will be on screen.
  page = { body: (event as Event & { newDocument: Document }).newDocument.body, control: new AbortController() };
});

/**
 * Aborted when the visitor leaves the page. For something of a page that has been left already,
 * while it was still loading, aborted from the start.
 */
export function pageSignal(of?: Element) {
  return !of || page.body?.contains(of) ? page.control.signal : AbortSignal.abort();
}

/**
 * Run `start` on this page and on every later one that has `where`. A function it returns runs when
 * the page is left, as does everything that was given its signal.
 *
 * `early`: before the new page is shown, for what would jump if it came a moment later (the header).
 * Otherwise once the page's own scripts have run.
 */
export function onPage(start: Start, { where, early = false }: { where?: string; early?: boolean } = {}) {
  const done = new WeakSet<HTMLElement>();
  const run = () => {
    const body = document.body;
    if (done.has(body)) return;
    done.add(body);
    if (where && !document.querySelector(where)) return;
    const signal = pageSignal();
    const stop = start(signal);
    if (typeof stop === 'function') signal.addEventListener('abort', () => stop(), { once: true });
  };
  document.addEventListener(early ? 'astro:after-swap' : 'astro:page-load', run);
  run();
}
