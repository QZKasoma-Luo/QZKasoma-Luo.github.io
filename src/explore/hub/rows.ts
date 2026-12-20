// A list of links that calls up models: lit by the pointer, by the keyboard, or by
// whatever the dots show on their own. Used on the hub and on the front page.
import type { Hub } from './live';

export interface Rows {
  readonly pages: string[];
  /** The page whose row is lit. */
  readonly now: string | null;
  /** Light a row because the dots went there by themselves. */
  mark(id: string | null): void;
  /** Light a row at once, and after `wait` milliseconds send the dots. The pointer may only be passing. */
  point(id: string | null, wait?: number): void;
  open(id: string): void;
  /** The dots are ready. */
  ready(hub: Hub): void;
}

/** `touch`: the layout in which the list is scrolled instead of pointed at. */
export function rows(list: HTMLElement, touch: MediaQueryList): Rows {
  const links = [...list.querySelectorAll<HTMLAnchorElement>('[data-page]')], page = (link: HTMLElement) => link.dataset.page!;
  let hub: Hub | null = null, now: string | null = null, timer = 0;
  const mark = (id: string | null) => {
    now = id;
    links.forEach((l) => l.classList.toggle('is-current', page(l) === id));
  };
  const point = (id: string | null, wait = 0) => {
    mark(id);
    clearTimeout(timer);
    timer = window.setTimeout(() => hub?.point(id), wait);
  };
  const leave = () => {
    clearTimeout(timer);
    const held = links.find((l) => l.matches(':focus-visible'));
    if (held) point(page(held));
    else if (hub) hub.leave();
    else mark(null);
  };
  links.forEach((link) => {
    link.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && !touch.matches) point(page(link), 80);
    });
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) point(page(link));
    });
  });
  list.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !touch.matches) leave();
  });
  list.addEventListener('focusout', (e) => {
    if (!list.contains(e.relatedTarget as Node | null)) leave();
  });
  return {
    pages: links.map(page),
    get now() {
      return now;
    },
    mark, point,
    open: (id) => links.find((l) => page(l) === id)?.click(),
    ready(h) {
      hub = h;
      if (now) hub.point(now);
    },
  };
}
