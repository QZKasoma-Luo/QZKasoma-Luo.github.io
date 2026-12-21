// The whole car as meshes. `half…` and every piece that opens stand for one side and are drawn twice.
import type { Sheet } from '../../../scene/draft';
import { Pen } from '../../kit/pen';
import { bay } from './bay';
import { skin } from './body';
import type { Kit } from './body';
import { boot, inner } from './inner';
import { driver, inside } from './inside';
import { Shell } from './skin';
import { face, lamps, rest, single, windows } from './trim';
import { brake, wheel } from './wheel';

/**
 * `half`, `fill` and `glass` stay put; `door`, `back`, `bonnet` and `lid` open, each with the glass
 * that goes with it (`doorPane`, `backPane`, and `lens`, the inner tail lamp). `bay` and `boot` are
 * what one sees once the hood or the lid is up, drawn whole.
 */
export type CarPart = 'half' | 'fill' | 'one' | 'solo' | 'glass' | 'door' | 'back' | 'bonnet' | 'lid' | 'doorPane' | 'backPane' | 'lens' | 'bay' | 'boot' | 'wheel' | 'discs' | 'drums';

/** `plate`: which picture of the scene's sheet the number plate shows, and the material that looks it up. */
export function car(plate: { picture: number; mat: number }): Record<CarPart, Sheet> {
  const k: Kit = { body: new Shell(), door: new Shell(), back: new Shell(), bonnet: new Shell(), lid: new Shell(), fill: new Pen(), glass: new Shell(), doorPane: new Shell(), backPane: new Shell(), lens: new Shell() };
  const one = new Shell(), solo = new Pen();
  skin(k);
  windows(k);
  lamps(k);
  face(k);
  rest(k);
  inside(k.fill);
  inner(k);
  single(one, solo, plate);
  driver(solo);
  return {
    half: k.body.finish(), fill: k.fill.finish(), one: one.finish(), solo: solo.finish(), glass: k.glass.finish(),
    door: k.door.finish(), back: k.back.finish(), bonnet: k.bonnet.finish(), lid: k.lid.finish(), doorPane: k.doorPane.finish(), backPane: k.backPane.finish(), lens: k.lens.finish(),
    bay: bay().finish(), boot: boot().finish(), wheel: wheel().finish(), discs: brake(true).finish(), drums: brake(false).finish(),
  };
}
