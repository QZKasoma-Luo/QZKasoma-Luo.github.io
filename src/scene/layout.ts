// How the model sits on the page. The live canvas, the still image behind it
// and the sky artwork all use these numbers, so they line up at any size.
import type { Fade, View } from './renderer';
import type { Station } from './stage';
import { STATIONS } from './stage';

/** The anchored box that holds the still and the sky, in world units around the home target. */
export const BOX = { left: 10, right: 16, top: 0.545, span: STATIONS.home.span };
export const BOX_WIDTH = BOX.left + BOX.right;

/** The sun in the sky artwork, in the same units. */
export const SUN_AT = { x: 2.05, y: -5.0, r: 1.62 };

/** Dot fade, in world units left of the target, then from the bottom edge. */
const FADE_LEFT: [number, number] = [8.9, 6.2];

/** What the far shore has to show, in world units: all of it, and the part left of the target. */
const ACROSS = { width: 10.9, left: 6.46 };
/** How far left her rock may stand on a narrow page, in pixels: just right of the notes. */
const ROCK = 540;

/** `words` is where the notes beside the drawing end, in pixels from the left. */
export function frame(station: Station, width: number, height: number, cx: number, zoom = 1, words = 0): { view: View; fade: Fade } {
  const home = station === 'home';
  const base = STATIONS[station];
  const abroad = station === 'zhuhai';
  let span = home ? BOX.span / zoom : base.span / Math.min(1, (width / height) * 0.86);
  // Close-ups sit a little high, clear of the title block in the lower corner.
  const tall = width / height < 1.2;
  let middle = home ? cx : tall ? 0.5 : Math.min(cx + 0.02, 0.73);
  if (abroad && !tall) {
    // The widest view: it starts right of the words, with her rock, and ends with the smaller shell.
    span = Math.max(span, (height * ACROSS.width) / (width - ROCK));
    middle = Math.max(middle, (ROCK + (ACROSS.left * height) / span) / width);
  }
  const view: View = { ...base, span, cx: middle, cy: home ? BOX.top : tall ? 0.5 : 0.41 };
  const unit = height / span;
  const at = (u: number) => cx - (u * unit) / width;
  // The far shore has open sky above it and runs as far left as the overview does.
  const open = home || abroad;
  const edge = Math.max(cx - 0.385, (words - 24) / width);
  const x: Fade['x'] = home ? [at(FADE_LEFT[0]), at(FADE_LEFT[1]), 1.5, 1.6] : tall ? [-0.4, -0.2, 1.5, 1.6] : abroad ? [edge, Math.max(edge + 84 / width, cx - 0.3), 1.5, 1.6] : [cx - 0.33, cx - 0.15, 1.5, 1.6];
  // Other close-ups reach the top edge, so they thin out under the header.
  const y: Fade['y'] = open ? [0, 0.085, 1.5, 1.6] : tall ? [0, 0.085, 0.92, 1] : [0, 0.085, 1 - 84 / height, 1 - 32 / height];
  return { view, fade: { x, y } };
}
