// Where the sun stands over the earth at a moment, for the night on both globes.
import type { Vec3 } from '../../scene/math';

const RAD = Math.PI / 180;
/**
 * The point of the earth that has the sun straight above it, on the unit sphere in the frame of
 * ./routes.ts. The Astronomical Almanac's short formula, good to a hundredth of a degree.
 */
export function sunOver(date: Date): Vec3 {
  const d = date.getTime() / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * RAD, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = 23.439 * RAD, up = Math.asin(Math.sin(tilt) * Math.sin(l)), right = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)), day = (280.4606 + 360.985647 * d) * RAD, lon = right - day;
  return [Math.cos(up) * Math.sin(lon), Math.sin(up), Math.cos(up) * Math.cos(lon)];
}
