// The hall in plan. Metres; the floor lies at y = 0, the turntable in the middle of it.
// Nine walls: three are the window, away from the reader (−z), six are cabins.
import type { Sheet } from '../../../scene/draft';
import { TAU, pose } from '../../../scene/math';
import type { Mat4, Vec3 } from '../../../scene/math';

/** Distance of the walls from the middle, the height they reach, and where the ceiling gets flat. */
export const WALL = 11, HIGH = 5.2, TOP = 6.6, FLAT = 6.8;
export const SIDES = 9, SIDE = TAU / SIDES;
/** Width of one wall. */
export const WIDE = 2 * WALL * Math.tan(SIDE / 2);
/** The turntable, its lights and the dark round it lies in. */
export const TABLE = 2.72, RIM = 6.3;
/** A cabin's door, as half width and height, and how deep the cabin is. */
export const DOOR = 3, LINTEL = 3.35, DEEP = 4.2;
/** How far the middle of the car drives out to a cabin. */
export const DRIVE = 5;

/** Directions are angles round y from the reader's side (+z) towards +x. The cabins go from left to right for someone in the middle. */
export const CABINS = ['campus', 'mill', 'line', 'bench', 'class', 'lab'] as const;
export type Cabin = (typeof CABINS)[number];
export const bearing = (i: number) => (2.5 - i) * SIDE;
export const ahead = (a: number, r = 1, y = 0): Vec3 => [Math.sin(a) * r, y, Math.cos(a) * r];
/** Stand on a wall: x to the right for someone in the hall, z into the hall. */
export const wall = (a: number, r = WALL): Mat4 => pose(Math.sin(a) * r, 0, Math.cos(a) * r, a + Math.PI);

/** The car's middle along its own axis, and the turn that points its nose along a bearing. */
export const MIDDLE = 1.41;
export const steer = (a: number) => a + Math.PI / 2;

/** What a worker hands over instead of copying it. */
export const buffers = (parts: Record<string, Sheet>) => Object.values(parts).flatMap((s) => [s.position.buffer, s.normal.buffer, s.color.buffer, s.linePosition.buffer, s.lineColor.buffer, ...(s.index ? [s.index.buffer] : [])]) as ArrayBuffer[];
