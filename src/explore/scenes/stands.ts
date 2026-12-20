// The places a camera can stand in: each is one of the site's own models on a canvas
// of its own. A stand draws its model for any camera and any sun, and hands the
// picture on to the lens instead of showing it.
import type { Mat4, Vec3 } from '../../scene/math';
import { inWorker } from '../kit/inworker';
import { OPEN, createStudio } from '../kit/studio';
import type { Passes, Shot, Studio, View } from '../kit/studio';

export interface Light {
  /** 0 the clay model by day, 1 the chart by night. */
  night: number;
  dir: Vec3;
  light: Vec3;
}
/** What the lens needs to know about a finished frame. */
export interface Raw {
  vp: Mat4;
  eye: Vec3;
  near: number;
  far: number;
}
export interface Stand {
  gl: WebGL2RenderingContext;
  resize(width: number, height: number, ratio: number): unknown;
  readonly depth: WebGLTexture;
  draw(view: View, time: number, light: Light, shadow: boolean, into: WebGLFramebuffer): Raw | null;
  dispose(): void;
}
export type Model = 'shore' | 'campus' | 'bridge' | 'line' | 'network' | 'coasts';
type Make = (canvas: HTMLCanvasElement, capture: boolean) => Promise<Stand>;

/** The loose colour register of the prints, less of it: a lens is better than a press. */
const LOOSE = 0.2;

/** A scene that runs on the shared studio. Its own sun gives way to the one of the hour. */
function stand(studio: Studio, shot: (view: View, time: number, night: number, shadow: boolean) => Shot, passes: Passes = {}): Stand {
  return {
    gl: studio.gl, resize: studio.resize, dispose: studio.dispose,
    get depth() { return studio.depth; },
    draw(view, time, light, shadow, into) {
      const s = shot(view, time, light.night, shadow);
      return studio.render({ ...s, sun: { ...s.sun, dir: light.dir, light: light.light } }, { ...passes, into });
    },
  };
}

export const STANDS: Record<Model, Make> = {
  async shore(canvas, capture) {
    const [b, r, s] = await Promise.all([import('../../scene/build'), import('../../scene/renderer'), import('../../scene/stage')]);
    const model = await inWorker(() => new Worker(new URL('../../scene/worker.ts', import.meta.url), { type: 'module' }), b.build);
    const renderer = r.createRenderer(canvas, model, capture), stage = new s.Stage();
    return {
      gl: renderer.gl, resize: renderer.resize, dispose: renderer.dispose,
      get depth() { return renderer.depth; },
      draw(view, time, light, shadow, into) {
        const near = view.near ?? r.NEAR, far = view.far ?? 190, f = stage.frame(time, view, OPEN, light.night, shadow, LOOSE);
        // No sonar on a photograph.
        const vp = renderer.render({ ...f, ping: 0, sun: { dir: light.dir, light: light.light } }, into);
        return vp && { vp, eye: r.projection(view, 1).eye, near, far };
      },
    };
  },
  async campus(canvas, capture) {
    const [m, s] = await Promise.all([import('../campus/model'), import('../campus/scene')]);
    const studio = createStudio(canvas, s.CHUNK, capture), [model, years] = await Promise.all([inWorker(() => new Worker(new URL('../campus/worker.ts', import.meta.url), { type: 'module' }), m.build), s.years()]);
    const show = new s.Show(studio, model, years);
    return stand(studio, (view, time, night, shadow) => show.frame({ ...s.START, own: 0, hour: night > 0.3 ? 21 : 12 }, time, night, view, OPEN, shadow, LOOSE));
  },
  async bridge(canvas, capture) {
    const [m, s] = await Promise.all([import('../bridge/model'), import('../bridge/scene')]);
    const studio = createStudio(canvas, s.CHUNK, capture), model = await inWorker(() => new Worker(new URL('../bridge/worker.ts', import.meta.url), { type: 'module' }), m.build);
    // An evening with more traffic than on the bridge's own page: every lamp leaves a line.
    const show = new s.Show(studio, model, 210, 0.95);
    return stand(studio, (view, time, night, shadow) => show.frame({ ...s.START, x: 96 + ((time * 1.7 + 8) % 46) }, time, night, view, OPEN, shadow, LOOSE), { over: show.sea.pass });
  },
  async line(canvas, capture) {
    const [m, s, p] = await Promise.all([import('../line/model'), import('../line/scene'), import('../line/plan')]);
    const studio = createStudio(canvas, s.CHUNK, capture), show = new s.Show(studio, await inWorker(() => new Worker(new URL('../line/worker.ts', import.meta.url), { type: 'module' }), m.build));
    const line = new p.Line(p.plan(() => false));
    return stand(studio, (view, time, night, shadow) => {
      line.run(p.WARM + time);
      return show.frame(line, time, night, view, OPEN, shadow, 1, LOOSE);
    });
  },
  async network(canvas, capture) {
    const [m, s, w] = await Promise.all([import('../network/model'), import('../network/scene'), import('../network/sim')]);
    const studio = createStudio(canvas, s.CHUNK, capture), show = new s.Show(studio, await inWorker(() => new Worker(new URL('../network/worker.ts', import.meta.url), { type: 'module' }), m.build));
    const sim = new w.Sim(), none = sim.nodes.map(() => 0);
    return stand(studio, (view, time, _night, shadow) => {
      sim.run(w.WARM + time);
      return show.frame({ sim, fence: none, anger: none, hot: -1 }, time, view, OPEN, shadow);
    }, show.passes);
  },
  async coasts(canvas, capture) {
    const [m, s, r] = await Promise.all([import('../coasts/model'), import('../coasts/scene'), import('../coasts/relief')]);
    const studio = createStudio(canvas, s.CHUNK, capture), show = new s.Show(studio, m.build(), await Promise.all([r.read('estuary'), r.read('salish')]));
    return stand(studio, (view, time, night, shadow) => show.frame({ gate: -30, level: 0, keep: 0 }, time, night, view, OPEN, shadow, LOOSE), show.slab);
  },
};
