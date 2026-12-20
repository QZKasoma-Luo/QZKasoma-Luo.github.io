// The lap. Ring Road carries seven years, one month every few degrees, and the
// stops are the dated entries of the résumé. Shared by the page and the model.
import { TAU } from '../../scene/math';

export const LAP = 84;
/** Months since September 2020, the first month on the ring. */
export const month = (year: number, m: number) => (year - 2020) * 12 + (m - 9);
/** Angle on the ring from the pointer. It runs with the traffic, counter-clockwise seen from above. */
export const bearing = (months: number) => (months / LAP) * TAU;

export interface Stop {
  id: string;
  at: number;
  /** End of a spell away from campus. */
  until?: number;
  year: string;
  /** Place on the model the camera leans towards, or the direction it points away to. */
  place?: 'engineering' | 'fountain';
  away?: { bearing: number };
}

/** Initial great-circle bearing between two places, in radians from north. */
function heading(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180, [la, lo] = [a[0] * r, a[1] * r], [lb, lp] = [b[0] * r, b[1] * r];
  return Math.atan2(Math.sin(lp - lo) * Math.cos(lb), Math.cos(la) * Math.sin(lb) - Math.sin(la) * Math.cos(lb) * Math.cos(lp - lo));
}
export const CAMPUS: [number, number] = [48.463, -123.312];

export const STOPS: Stop[] = [
  { id: 'start', at: month(2020, 9), year: '2020', place: 'engineering' },
  { id: 'sidney', at: month(2022, 9), until: month(2023, 1), year: '2022', away: { bearing: heading(CAMPUS, [48.65, -123.4]) } },
  { id: 'zhuhai', at: month(2023, 1), until: month(2023, 8), year: '2023', away: { bearing: heading(CAMPUS, [22.27, 113.58]) } },
  { id: 'back', at: month(2023, 8), year: '2023', place: 'engineering' },
  { id: 'degree', at: month(2025, 6), year: '2025', place: 'fountain' },
  { id: 'masters', at: month(2025, 9), year: '2025', place: 'engineering' },
  { id: 'next', at: month(2027, 1), year: '2027' },
];
/** The stop whose time a month falls in. */
export const spell = (months: number) => [...STOPS].reverse().find((s) => months >= s.at - 0.01) ?? STOPS[0];
