// What moves, and where the camera stands. Pure functions of time, so a still
// and a live frame at the same second are the same picture.
import { BUOY, LINKS, NODES, ROV } from './parts/sea';
import { LAB, PIER } from './parts/shore';
import { CROWN, ROAD, across, onRoad } from './parts/zhuhai';
import { TAU, apply, clamp, lerp3, normalize, pose, smooth } from './math';
import type { Mat4, Vec3 } from './math';
import type { Frame, View } from './renderer';

export type Station = 'home' | 'shore' | 'vehicle' | 'seabed' | 'zhuhai';

/** Camera stations. `cx`/`cy` are set per layout by the caller. */
export const STATIONS: Record<Station, Omit<View, 'cx' | 'cy'>> = {
  home: { target: [0.9, -0.15, 0], yaw: -0.2, pitch: 0.125, span: 17.5 },
  shore: { target: [5.4, 3.42, 0], yaw: -0.42, pitch: 0.2, span: 12 },
  vehicle: { target: [-2.5, -2.15, 1.8], yaw: -0.3, pitch: 0.08, span: 6.2 },
  seabed: { target: [-4.1, -3.55, 1.2], yaw: 0.2, pitch: 0.12, span: 7.0 },
  zhuhai: { target: across([0.6, 1.25, 0]), yaw: -0.47, pitch: 0.06, span: 13 },
};

/** Points the page pins its notes to. */
export const PINS: Record<Exclude<Station, 'home'>, Vec3> = {
  shore: [LAB.x - 0.85, LAB.y + 0.72, LAB.z + 0.5],
  vehicle: [ROV.x, ROV.y + 0.2, ROV.z],
  seabed: NODES[1].top,
  zhuhai: CROWN,
};

/** Where the sun of the sky artwork stands when the far shore is in view. */
export const SUNRISE = across([0.9, 3.2, -1.95]);

const PERIOD = 7.2;
const MODEM: Vec3 = [BUOY.x, -1.2 * BUOY.s, BUOY.z];

export class Stage {
  private data = new Float32Array(10 * 320);
  private n = 0;

  private stroke(points: Vec3[], u0: number, u1: number, width: number, kind: number) {
    const k = points.length - 1;
    for (let i = 0; i < k; i += 1) {
      const a = points[i], b = points[i + 1];
      this.data.set([a[0], a[1], a[2], b[0], b[1], b[2], u0 + ((u1 - u0) * i) / k, u0 + ((u1 - u0) * (i + 1)) / k, width, kind], this.n * 10);
      this.n += 1;
    }
  }

  frame(time: number, view: View, fade: Frame['fade'], night: number, shadow: boolean, shift = 0.55): Frame {
    const t = time;
    const buoy = pose(BUOY.x, 0.03 + 0.045 * Math.sin(t * 0.92), BUOY.z, 0.25 + 0.05 * Math.sin(t * 0.21), 0.035 * Math.sin(t * 0.8 + 1), 0.045 * Math.sin(t * 0.7), BUOY.s);
    const vx = ROV.x + 0.42 * Math.sin(t * 0.21), vy = ROV.y + 0.13 * Math.sin(t * 0.43 + 0.6), vz = ROV.z + 0.16 * Math.sin(t * 0.29);
    const turn = 0.74 + 0.16 * Math.cos(t * 0.21);
    const vehicle = pose(vx, vy, vz, turn, 0.03 * Math.sin(t * 0.5), -0.05 + 0.03 * Math.sin(t * 0.37), ROV.s);
    const drift = t * 0.05;
    const fish = pose(-7.2 + 0.9 * Math.sin(drift), -1.75 + 0.12 * Math.sin(t * 0.3), 1.2, 0.15 * Math.cos(drift), 0, 0.04 * Math.sin(t * 0.5));
    // The boat clears the view while the camera crosses the water.
    const boat = pose(2 - Math.sin(t * 0.021) + 16 * smooth(-1, -20, view.target[2]), 0.02 + 0.02 * Math.sin(t * 0.8), -12.5, 0.16, 0.012 * Math.sin(t * 0.6), 0.02 * Math.sin(t * 0.75), 1.35);

    this.n = 0;
    // Tether: down from the A-frame, then a slack curve to the clamp
    const top: Vec3 = [PIER.x1 - 0.95, PIER.y + 0.86, PIER.z];
    const clampAt = apply(vehicle, [0.36, 0.2, 0]);
    const rope: Vec3[] = [];
    for (let i = 0; i <= 26; i += 1) {
      const k = i / 26, p = lerp3(top, clampAt, k);
      const sag = Math.sin(k * Math.PI);
      rope.push([p[0] + sag * (0.52 + 0.05 * Math.sin(t * 0.4)), p[1] - sag * 0.4, p[2] + sag * 0.12]);
    }
    this.stroke(rope, 0, 1, 1.35, 0);
    // Acoustic links between the frames and up to the gateway
    const modem = apply(buoy, [0, -1.2, 0]);
    LINKS.forEach(([a, b], i) => {
      const A = NODES[a].top, B = b < 0 ? modem : NODES[b].top, pts: Vec3[] = [];
      for (let k = 0; k <= 12; k += 1) {
        const q = k / 12, p = lerp3(A, B, q);
        pts.push([p[0], p[1] + Math.sin(q * Math.PI) * (b < 0 ? 0 : 0.42), p[2]]);
      }
      const phase = [0.1, 0.55, 0.36, 0.8, 0.22, 0.68][i] ?? 0;
      this.stroke(pts, phase, phase + 1, 2.1, 1);
    });
    // Radio hop from the buoy to the lab mast
    const mast = apply(buoy, [0.14, 2.25, 0.05]), lab: Vec3 = [LAB.x - 0.55, LAB.y + 2.45, LAB.z - 0.28], hop: Vec3[] = [];
    for (let k = 0; k <= 22; k += 1) {
      const q = k / 22, p = lerp3(mast, lab, q);
      hop.push([p[0], p[1] + Math.sin(q * Math.PI) * 1.35, p[2]]);
    }
    this.stroke(hop, 0, 1, 1.9, 2);
    // Two shuttle buses on the bridge, one each way
    for (const [from, pace] of [[0.2, 0.011], [0.72, -0.013]]) {
      const s = (((from + t * pace) % 1) + 1) % 1 * (ROAD - 1);
      this.stroke([onRoad(s), onRoad(s + 0.34)], 0, 1, 1.5, 0);
    }

    const s = (t % PERIOD) * 2.9;
    const spin = t * 0.42;
    const nose = apply(vehicle, [-0.45, -0.03, 0]), ahead = apply(vehicle, [-1.45, -0.16, 0]);
    return {
      view, fade, time: t, night, shadow, shift,
      ping: s > 17 ? 0 : Math.max(s, 0.001),
      pingFrom: [modem[0], modem[1], modem[2]],
      buoy, vehicle, fish, boat,
      strokes: this.data.subarray(0, this.n * 10),
      strokeCount: this.n,
      lamp: normalize([Math.cos(spin), -0.03, Math.sin(spin)]),
      vehicleNose: nose,
      vehicleDir: normalize([ahead[0] - nose[0], ahead[1] - nose[1], ahead[2] - nose[2]]),
    };
  }
}

export { MODEM, TAU, clamp, smooth };
export type { Mat4 };
