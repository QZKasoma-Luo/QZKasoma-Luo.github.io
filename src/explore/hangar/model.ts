// Everything in the hangar, as meshes. Built in a worker.
import { TAU } from '../../scene/math';
import { Pen } from '../kit/pen';
import { car } from './car';
import { FIRST } from './hall/boards';
import { cabins } from './hall/cabins';
import { hull } from './hall/hull';
import { HALL_M } from './hall/matter';
import { arch, ceiling, hoop, shell } from './hall/shell';
import type { Model } from './scene';

export function build(): Model {
  const floor = new Pen(), n = 72, R = 16.5;
  for (let i = 0; i < n; i += 1) floor.tri([0, 0, 0], [Math.sin((i / n) * TAU) * R, 0, Math.cos((i / n) * TAU) * R], [Math.sin(((i + 1) / n) * TAU) * R, 0, Math.cos(((i + 1) / n) * TAU) * R], 0xffffff);
  return { ...car({ picture: FIRST.plate, mat: HALL_M.board }), ...shell(), cabins: cabins(), ceiling: ceiling(), hull: hull(), floor: floor.finish(), hoop: hoop(3.05, 3), ring: hoop(2.5, 7), arch: arch() };
}
