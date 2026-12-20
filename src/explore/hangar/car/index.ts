// The whole car as meshes. `half…` stand for one side and are drawn twice.
import type { Sheet } from '../../../scene/draft';
import { Pen } from '../../kit/pen';
import { skin } from './body';
import { driver, inside } from './inside';
import { Shell } from './skin';
import { face, lamps, rest, single, windows } from './trim';
import { brake, wheel } from './wheel';

export type CarPart = 'half' | 'fill' | 'one' | 'solo' | 'glass' | 'wheel' | 'discs' | 'drums';

/** `plate`: which picture of the scene's sheet the number plate shows, and the material that looks it up. */
export function car(plate: { picture: number; mat: number }): Record<CarPart, Sheet> {
  const half = skin(), glass = new Shell(), fill = new Pen(), one = new Shell(), solo = new Pen();
  windows(half, glass);
  lamps(half, glass);
  face(half, fill);
  rest(half, fill);
  inside(fill);
  single(one, solo, plate);
  driver(solo);
  return { half: half.finish(), fill: fill.finish(), one: one.finish(), solo: solo.finish(), glass: glass.finish(), wheel: wheel().finish(), discs: brake(true).finish(), drums: brake(false).finish() };
}
