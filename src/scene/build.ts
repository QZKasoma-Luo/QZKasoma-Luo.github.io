// Assembles the whole model. Pure data in and out, so it can run in a worker
// and leave the main thread free while the page settles.
import { Draft } from './draft';
import type { Sheet } from './draft';
import { ground, mountains } from './terrain';
import type { Surface } from './terrain';
import { kelp, lab, lighthouse, pier, rocks, trees } from './parts/shore';
import { NODES, boat, buoy, cable, fish, mooring, sensor, vehicle } from './parts/sea';
import { bridge, city, fisher, theatre } from './parts/zhuhai';

export interface Model {
  surfaces: Surface[];
  still: Sheet;
  /** The shore across the water. */
  far: Sheet;
  buoy: Sheet;
  vehicle: Sheet;
  fish: Sheet;
  boat: Sheet;
}

const draw = (...parts: ((d: Draft) => void)[]) => {
  const d = new Draft();
  for (const part of parts) part(d);
  return d.finish();
};

export function build(): Model {
  return {
    surfaces: [ground(), mountains()],
    still: draw(lighthouse, lab, pier, trees, rocks, kelp, mooring, cable, (d) => NODES.forEach((n, i) => sensor(d, n.at, n.s, i * 1.3 + 0.35))),
    far: draw(bridge, theatre, fisher, city),
    buoy: draw(buoy),
    vehicle: draw(vehicle),
    fish: draw(fish),
    boat: draw(boat),
  };
}

export function buffers(model: Model): ArrayBufferLike[] {
  const out: ArrayBufferLike[] = [];
  for (const s of model.surfaces) out.push(s.position.buffer, s.normal.buffer, s.color.buffer, s.index.buffer);
  for (const s of [model.still, model.far, model.buoy, model.vehicle, model.fish, model.boat]) {
    out.push(s.position.buffer, s.normal.buffer, s.color.buffer, s.linePosition.buffer, s.lineColor.buffer);
  }
  return out;
}
