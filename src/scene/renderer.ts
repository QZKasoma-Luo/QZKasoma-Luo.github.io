// A small WebGL2 renderer written for this one model. No library: the passes are
// shadow → mirror → model (multisampled) → print.
import type { Model } from './build';
import type { Sheet } from './draft';
import type { Surface } from './terrain';
import { CUT, EAST, FLOOR, WEST } from './terrain';
import { LIGHT } from './parts/shore';
import { across } from './parts/zhuhai';
import { frustum, identity, invert, lookAt, multiply, normalize, ortho, smooth } from './math';
import type { Mat4, Vec3 } from './math';
import { BEAM_FS, BEAM_VS, DEPTH_FS, INK_FS, INK_VS, MODEL_FS, MODEL_VS, PRINT_FS, QUAD_VS, STROKE_FS, STROKE_VS, WATER_FS, WATER_VS } from './shaders';

export interface View {
  target: Vec3;
  yaw: number;
  pitch: number;
  /** World units that fit the canvas height at the target. */
  span: number;
  /** Where the target sits on the canvas, as fractions from the top left. */
  cx: number;
  cy: number;
  /** A camera that stands somewhere else than the hero's: how far from the target, and what it can see. */
  dist?: number;
  near?: number;
  far?: number;
}

/** Dot-fade limits as fractions: left start/end, right start/end; bottom start/end, top start/end. */
export interface Fade {
  x: [number, number, number, number];
  y: [number, number, number, number];
}

export interface Frame {
  view: View;
  fade: Fade;
  time: number;
  night: number;
  /** Radius of the sonar ring; 0 hides it. */
  ping: number;
  pingFrom: Vec3;
  buoy: Mat4;
  vehicle: Mat4;
  fish: Mat4;
  boat: Mat4;
  /** Segments for screen-facing strokes: a, b, u0, u1, width, kind. */
  strokes: Float32Array;
  strokeCount: number;
  lamp: Vec3;
  vehicleNose: Vec3;
  vehicleDir: Vec3;
  shadow: boolean;
  shift: number;
  /** Another sun than the hero's. */
  sun?: { dir: Vec3; light: Vec3 };
}

const DIST = 34;
export const NEAR = 9;
const FAR = 190;
const SUN = normalize([-0.62, 0.72, 0.5]), SUNLIGHT: Vec3 = [0.8, 0.765, 0.7];

interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
  indexed: boolean;
}

export function projection(view: View, aspect: number) {
  const { target, yaw, pitch, span, cx, cy, dist = DIST, near = NEAR, far = FAR } = view;
  const eye: Vec3 = [
    target[0] + dist * Math.cos(pitch) * Math.sin(yaw),
    target[1] + dist * Math.sin(pitch),
    target[2] + dist * Math.cos(pitch) * Math.cos(yaw),
  ];
  const h = (span * near) / dist, w = h * aspect;
  const p = frustum(-cx * w, (1 - cx) * w, -(1 - cy) * h, cy * h, near, far);
  return { eye, vp: multiply(p, lookAt(eye, target)), near, far };
}

/** World point to canvas fractions. */
export function locate(vp: Mat4, p: Vec3): [number, number] {
  const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
  const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  return [(x / w + 1) / 2, (1 - y / w) / 2];
}

export function createRenderer(canvas: HTMLCanvasElement, model: Model, capture = false) {
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: capture,
  });
  if (!context) throw new Error('WebGL2 is not available');
  const gl: WebGL2RenderingContext = context;

  // ---- programs -----------------------------------------------------------
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    const a = shader(gl.VERTEX_SHADER, vs), b = shader(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, a);
    gl.attachShader(p, b);
    gl.linkProgram(p);
    const at = new Map<string, WebGLUniformLocation | null>();
    const u = (name: string) => {
      if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name));
      return at.get(name) ?? null;
    };
    const check = () => {
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) return;
      throw new Error(gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p) || 'link failed');
    };
    return { p, u, check };
  };
  const programs = {
    model: program(MODEL_VS, MODEL_FS),
    depth: program(MODEL_VS, DEPTH_FS),
    ink: program(INK_VS, INK_FS),
    water: program(WATER_VS, WATER_FS),
    stroke: program(STROKE_VS, STROKE_FS),
    beam: program(BEAM_VS, BEAM_FS),
    print: program(QUAD_VS, PRINT_FS),
  };
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const compiled = () => !parallel || Object.values(programs).every((x) => gl.getProgramParameter(x.p, parallel.COMPLETION_STATUS_KHR));

  // ---- geometry -----------------------------------------------------------
  const attribute = (slot: number, data: ArrayBufferView<ArrayBuffer>, size: number, type: number, normalised: boolean) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, type, normalised, 0, 0);
  };
  const vao = (fill: () => void) => {
    const v = gl.createVertexArray()!;
    gl.bindVertexArray(v);
    fill();
    gl.bindVertexArray(null);
    return v;
  };
  type Bytes = ArrayBufferView<ArrayBuffer>;
  const solid = (s: Sheet | Surface): Mesh => ({
    vao: vao(() => {
      attribute(0, s.position as Bytes, 3, gl.FLOAT, false);
      attribute(1, s.normal as Bytes, 4, gl.BYTE, true);
      attribute(2, s.color as Bytes, 4, gl.UNSIGNED_BYTE, true);
      if (s.index) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.index as Bytes, gl.STATIC_DRAW);
      }
    }),
    count: s.index?.length ?? s.position.length / 3,
    indexed: Boolean(s.index),
  });
  const ink = (s: Sheet): Mesh => ({
    vao: vao(() => {
      attribute(0, s.linePosition as Bytes, 3, gl.FLOAT, false);
      attribute(1, s.lineColor as Bytes, 4, gl.UNSIGNED_BYTE, true);
    }),
    count: s.linePosition.length / 3,
    indexed: false,
  });
  const ground = solid(model.surfaces[0]), range = solid(model.surfaces[1]);
  const parts = {
    still: { mesh: solid(model.still), ink: ink(model.still) },
    far: { mesh: solid(model.far), ink: ink(model.far) },
    buoy: { mesh: solid(model.buoy), ink: ink(model.buoy) },
    vehicle: { mesh: solid(model.vehicle), ink: ink(model.vehicle) },
    fish: { mesh: solid(model.fish), ink: ink(model.fish) },
    boat: { mesh: solid(model.boat), ink: ink(model.boat) },
  };
  const open = vao(() => {
    const p: number[] = [];
    const rows = [-178, -118, -60, -30, -16, -8, -3, CUT];
    for (let i = 1; i < rows.length; i += 1) {
      const [a, b] = [rows[i - 1], rows[i]], L = -120, R = 110;
      p.push(L, 0, a, L, 0, b, R, 0, a, R, 0, a, L, 0, b, R, 0, b);
    }
    attribute(0, new Float32Array(p), 3, gl.FLOAT, false);
  });
  const face = vao(() => {
    const z = CUT - 0.012;
    attribute(0, new Float32Array([WEST, 0, z, WEST, FLOOR, z, EAST, 0, z, EAST, 0, z, WEST, FLOOR, z, EAST, FLOOR, z]), 3, gl.FLOAT, false);
  });
  const strokeData = gl.createBuffer()!;
  const strokes = vao(() => {
    gl.bindBuffer(gl.ARRAY_BUFFER, strokeData);
    for (const [slot, size, offset] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 40, offset);
      gl.vertexAttribDivisor(slot, 1);
    }
  });
  const empty = gl.createVertexArray()!;

  // ---- targets ------------------------------------------------------------
  const SHADOW = 2048;
  const texture = (w: number, h: number, format: number, filter: number) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) {
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    return t;
  };
  const shadowMap = texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadowTarget = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
  gl.drawBuffers([gl.NONE]);

  // One shadow map, aimed at whichever shore the camera is on.
  const aim = (c: Vec3, sun = SUN) => {
    const eye: Vec3 = [c[0] + sun[0] * 34, c[1] + sun[1] * 34, c[2] + sun[2] * 34];
    return multiply(ortho(-15.5, 15.5, -11.5, 11.5, 8, 62), lookAt(eye, c));
  };
  const HERE: Vec3 = [1, -0.5, -2.4], THERE = across([1.5, 0.5, -3.5]), near = aim(HERE), away = aim(THERE);
  let light = near;

  let W = 0, H = 0, ratio = 1;
  let targets: {
    free(): void;
    sample: WebGLFramebuffer; resolve: WebGLFramebuffer; mirror: WebGLFramebuffer;
    color: WebGLTexture; depth: WebGLTexture; reflection: WebGLTexture; mw: number; mh: number;
  } | null = null;

  function allocate() {
    targets?.free();
    const color = texture(W, H, gl.RGBA8, gl.LINEAR), depth = texture(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST);
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const buffers: WebGLRenderbuffer[] = [];
    const store = (format: number, w: number, h: number, n: number) => {
      const r = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      if (n) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, format, w, h);
      else gl.renderbufferStorage(gl.RENDERBUFFER, format, w, h);
      buffers.push(r);
      return r;
    };
    const sample = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sample);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store(gl.RGBA8, W, H, samples));
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store(gl.DEPTH_COMPONENT24, W, H, samples));
    const resolve = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, resolve);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    const mw = Math.max(1, W >> 1), mh = Math.max(1, H >> 1);
    const reflection = texture(mw, mh, gl.RGBA8, gl.LINEAR);
    const mirror = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, mirror);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, reflection, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store(gl.DEPTH_COMPONENT24, mw, mh, 0));
    targets = {
      sample, resolve, mirror, color, depth, reflection, mw, mh,
      free() {
        for (const t of [color, depth, reflection]) gl.deleteTexture(t);
        for (const f of [sample, resolve, mirror]) gl.deleteFramebuffer(f);
        for (const b of buffers) gl.deleteRenderbuffer(b);
      },
    };
  }

  function resize(width: number, height: number, dpr: number) {
    const w = Math.max(2, Math.round(width * dpr)), h = Math.max(2, Math.round(height * dpr));
    if (w === W && h === H) return false;
    W = w;
    H = h;
    ratio = dpr;
    canvas.width = w;
    canvas.height = h;
    allocate();
    return true;
  }

  const still = identity();
  const draw = (m: Mesh, mode: number = gl.TRIANGLES) => {
    gl.bindVertexArray(m.vao);
    if (m.indexed) gl.drawElements(mode, m.count, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(mode, 0, m.count);
  };

  let ready = false, shadowed = false;

  /** `into` takes the finished print instead of the canvas. */
  function render(f: Frame, into: WebGLFramebuffer | null = null) {
    if (!targets) return null;
    if (!ready) {
      if (!compiled()) return null;
      Object.values(programs).forEach((x) => x.check());
      ready = true;
    }
    const { eye, vp, near: first, far: last } = projection(f.view, W / H), sun = f.sun ? normalize(f.sun.dir) : SUN;
    const placed: [Mesh, Mat4][] = [
      [parts.still.mesh, still], [parts.buoy.mesh, f.buoy], [parts.vehicle.mesh, f.vehicle],
      [parts.fish.mesh, f.fish], [parts.boat.mesh, f.boat],
    ];
    const opposite: [Mesh, Mat4][] = [[parts.far.mesh, still]];
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // Shadow. It fades out and in again around the change of shore, so nothing pops.
    const reach = f.view.target[2], abroad = reach < -17;
    const cast = abroad ? smooth(-18, -29, reach) : smooth(-16, -6, reach);
    if (f.sun) {
      if (f.shadow || !shadowed) light = aim(abroad ? THERE : HERE, sun);
    } else {
      const side = abroad ? away : near;
      if (side !== light) shadowed = false;
      light = side;
    }
    // Once the camera is across, the near shore lies behind it.
    const gone = reach < -30;
    const low = identity();
    low[5] = 1 - 0.7 * smooth(-3, -29, reach);
    if (f.shadow || !shadowed) {
      shadowed = true;
      const s = programs.depth;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(s.p);
      gl.uniformMatrix4fv(s.u('u_vp'), false, light);
      gl.uniformMatrix4fv(s.u('u_light'), false, light);
      gl.uniform1f(s.u('u_time'), f.time);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.4, 2);
      gl.uniformMatrix4fv(s.u('u_model'), false, still);
      if (!abroad) draw(ground);
      for (const [m, at] of abroad ? opposite : placed) {
        gl.uniformMatrix4fv(s.u('u_model'), false, at);
        draw(m);
      }
    }

    const body = (matrix: Mat4, from: Vec3, clip: boolean) => {
      const s = programs.model;
      gl.useProgram(s.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.uniform1i(s.u('u_shadow'), 0);
      gl.uniformMatrix4fv(s.u('u_vp'), false, matrix);
      gl.uniformMatrix4fv(s.u('u_light'), false, light);
      gl.uniform3fv(s.u('u_sun'), sun);
      gl.uniform3fv(s.u('u_sunlight'), f.sun?.light ?? SUNLIGHT);
      gl.uniform3fv(s.u('u_eye'), from);
      gl.uniform4f(s.u('u_ping'), f.pingFrom[0], f.pingFrom[1], f.pingFrom[2], f.ping);
      gl.uniform1f(s.u('u_night'), f.night);
      gl.uniform1f(s.u('u_time'), f.time);
      gl.uniform1f(s.u('u_clip'), clip ? 1 : 0);
      gl.uniform1f(s.u('u_cut'), CUT);
      gl.uniform1f(s.u('u_cast'), cast);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1, 1);
      gl.uniformMatrix4fv(s.u('u_model'), false, still);
      if (!gone) draw(ground);
      // From close by the range would fill the sky, so it settles into low hills on the way.
      gl.uniformMatrix4fv(s.u('u_model'), false, low);
      draw(range);
      for (const [m, at] of gone ? opposite : [...placed, ...opposite]) {
        if (clip && (m === parts.vehicle.mesh || m === parts.fish.mesh)) continue;
        gl.uniformMatrix4fv(s.u('u_model'), false, at);
        draw(m);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    };

    // Mirror image for the open water
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.mirror);
    gl.viewport(0, 0, targets.mw, targets.mh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const flip = identity();
    flip[5] = -1;
    body(multiply(vp, flip), [eye[0], -eye[1], eye[2]], true);

    // Model
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.sample);
    gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    body(vp, eye, false);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const w = programs.water;
    const sea = (isFace: boolean) => {
      gl.useProgram(w.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets!.reflection);
      gl.uniform1i(w.u('u_mirror'), 0);
      gl.uniformMatrix4fv(w.u('u_vp'), false, vp);
      gl.uniform3fv(w.u('u_eye'), eye);
      gl.uniform4f(w.u('u_ping'), f.pingFrom[0], f.pingFrom[1], f.pingFrom[2], f.ping);
      gl.uniform2f(w.u('u_size'), W, H);
      gl.uniform1f(w.u('u_night'), f.night);
      gl.uniform1f(w.u('u_time'), f.time);
      gl.uniform1f(w.u('u_face'), isFace ? 1 : 0);
      gl.uniform1f(w.u('u_cut'), CUT);
      gl.bindVertexArray(isFace ? face : open);
      gl.drawArrays(gl.TRIANGLES, 0, isFace ? 6 : 42);
    };
    sea(false);

    // Ink lines sit on top of the faces they outline
    gl.depthMask(false);
    const p = programs.ink;
    gl.useProgram(p.p);
    gl.uniformMatrix4fv(p.u('u_vp'), false, vp);
    gl.uniform1f(p.u('u_night'), f.night);
    gl.uniform1f(p.u('u_cut'), CUT);
    for (const [part, at] of [[parts.far, still], [parts.still, still], [parts.buoy, f.buoy], [parts.vehicle, f.vehicle], [parts.boat, f.boat]] as const) {
      if (gone && part !== parts.far) continue;
      gl.uniformMatrix4fv(p.u('u_model'), false, at);
      draw(part.ink, gl.LINES);
    }

    sea(true);

    const k = programs.stroke;
    gl.useProgram(k.p);
    gl.uniformMatrix4fv(k.u('u_vp'), false, vp);
    gl.uniform2f(k.u('u_size'), W, H);
    gl.uniform1f(k.u('u_px'), ratio);
    gl.uniform1f(k.u('u_night'), f.night);
    gl.uniform1f(k.u('u_time'), f.time);
    gl.bindBuffer(gl.ARRAY_BUFFER, strokeData);
    gl.bufferData(gl.ARRAY_BUFFER, f.strokes as Bytes, gl.DYNAMIC_DRAW);
    gl.bindVertexArray(strokes);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.strokeCount);

    // Light cones
    const b = programs.beam;
    gl.useProgram(b.p);
    gl.bindVertexArray(empty);
    gl.uniformMatrix4fv(b.u('u_vp'), false, vp);
    gl.uniform3fv(b.u('u_eye'), eye);
    const beam = (from: Vec3, dir: Vec3, len: number, a: number, z: number, gain: number) => {
      if (gain < 0.004) return;
      gl.uniform3fv(b.u('u_from'), from);
      gl.uniform3fv(b.u('u_dir'), dir);
      gl.uniform1f(b.u('u_len'), len);
      gl.uniform2f(b.u('u_span'), a, z);
      gl.uniform1f(b.u('u_gain'), gain);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const lamp: Vec3 = [LIGHT.x, LIGHT.y + LIGHT.lamp, LIGHT.z];
    beam(lamp, f.lamp, 19, 0.1, 1.5, 0.62 * f.night);
    beam(lamp, [-f.lamp[0], f.lamp[1], -f.lamp[2]], 19, 0.1, 1.5, 0.62 * f.night);
    beam(f.vehicleNose, f.vehicleDir, 2.5, 0.07, 0.72, 0.24 + 0.4 * f.night);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.sample);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.resolve);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

    // Print
    const q = programs.print;
    gl.bindFramebuffer(gl.FRAMEBUFFER, into);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(q.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets.color);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, targets.depth);
    gl.uniform1i(q.u('u_color'), 0);
    gl.uniform1i(q.u('u_depth'), 1);
    gl.uniformMatrix4fv(q.u('u_inverse'), false, invert(vp));
    gl.uniform1f(q.u('u_cut'), CUT);
    gl.uniform2f(q.u('u_size'), W, H);
    gl.uniform2f(q.u('u_clipz'), first, last);
    gl.uniform1f(q.u('u_dist'), f.view.dist ?? 0);
    gl.uniform4f(q.u('u_fadeX'), ...f.fade.x);
    gl.uniform4f(q.u('u_fadeY'), ...f.fade.y);
    gl.uniform1f(q.u('u_px'), ratio);
    gl.uniform1f(q.u('u_unit'), H / f.view.span);
    gl.uniform1f(q.u('u_night'), f.night);
    gl.uniform1f(q.u('u_shift'), f.shift);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return vp;
  }

  return {
    gl,
    resize,
    render,
    /** Depth of the last frame, at full size. */
    get depth() { return targets!.depth; },
    dispose() {
      targets?.free();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

export type Renderer = ReturnType<typeof createRenderer>;
