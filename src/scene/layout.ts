// How the model sits on the page. The live canvas, the still image behind it
// and the sky artwork all use these numbers, so they line up at any size.
import type { Fade, View } from './renderer';
import type { Station } from './stage';
import { STATIONS } from './stage';

/** The anchored box that holds the still and the sky, in world units around the home target. */
export const BOX = { left: 10, right: 16, top: 0.545, span: STATIONS.home.span };
export const BOX_WIDTH = BOX.left + BOX.right;

/** Dot fade, in world units left of the target, then from the bottom edge. */
const FADE_LEFT: [number, number] = [8.9, 6.2];

export function frame(station: Station, width: number, height: number, cx: number, zoom = 1): { view: View; fade: Fade } {
  const home = station === 'home';
  const base = STATIONS[station];
  const span = home ? BOX.span / zoom : base.span / Math.min(1, (width / height) * 0.86);
  // Close-ups sit a little high, clear of the title block in the lower corner.
  const tall = width / height < 1.2;
  const view: View = { ...base, span, cx: home ? cx : tall ? 0.5 : Math.min(cx + 0.02, 0.73), cy: home ? BOX.top : tall ? 0.5 : 0.41 };
  const unit = height / span;
  const at = (u: number) => cx - (u * unit) / width;
  const x: Fade['x'] = home ? [at(FADE_LEFT[0]), at(FADE_LEFT[1]), 1.5, 1.6] : tall ? [-0.4, -0.2, 1.5, 1.6] : [cx - 0.33, cx - 0.15, 1.5, 1.6];
  // Close-ups reach the top edge, so they thin out under the header.
  const y: Fade['y'] = home ? [0, 0.085, 1.5, 1.6] : tall ? [0, 0.085, 0.92, 1] : [0, 0.085, 1 - 84 / height, 1 - 32 / height];
  return { view, fade: { x, y } };
}
