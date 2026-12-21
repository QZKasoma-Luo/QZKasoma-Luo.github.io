// The renderer the Explore pages share. Plain WebGL2, no library. A scene hands it
// meshes once and a list of what stands where for every frame; the passes are
// shadow → model (multisampled) → the scene's own passes → ink, strokes, light → print.
import type { Sheet } from '../../scene/draft';
import { frustum, lookAt, multiply, normalize, ortho } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import { DEPTH_FS, GLOW_FS, GLOW_VS, INK_VS, MODEL_VS, PRINT_FS, QUAD_VS, STROKE_FS, STROKE_VS, ink, model } from './shaders';

export interface View {
  target: Vec3;
  yaw: number;
  pitch: number;
  /** World units that fit the canvas height at the target. */
  span: number;
  /** Where the target sits on the canvas, as fractions from the top left. */
  cx: number;
  cy: number;
  /** Camera distance. Short distances give a wide lens. */
  dist?: number;
  near?: number;
  far?: number;
}

/** Dot-fade limits as fractions: left start/end, right start/end; bottom start/end, top start/end. */
export interface Fade {
  x: [number, number, number, number];
  y: [number, number, number, number];
}
export const OPEN: Fade = { x: [-2, -1, 2, 3], y: [-2, -1, 2, 3] };

export interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
  /** Its vertices are shared, and `count` counts corners. */
  indexed?: boolean;
}
export interface Part {
  solid: Mesh;
  ink: Mesh;
}
export interface Item {
  part: Part;
  at: Mat4;
  /** Colour laid over the part: r g b 0–1 and how much. */
  tint?: [number, number, number, number];
  /** Strength of its own edge lines. */
  ink?: number;
  shade?: boolean;
  /** Leave it out of the mirror image. */
  mirror?: boolean;
  hidden?: boolean;
}

export interface Shot {
  view: View;
  fade: Fade;
  time: number;
  night: number;
  items: Item[];
  /** Direction to the sun, its colour, and the box its shadow map covers. */
  sun: { dir: Vec3; light: Vec3; at: Vec3; reach: number; deep: number; soft?: number };
  /** Redraw the shadow map. */
  shadow: boolean;
  strokes?: Strokes;
  glows?: Glows;
  /** Colour register error, in pixels. */
  shift: number;
  line?: number;
  edge?: number;
  ao?: number;
  reach?: number;
  /** Lighter pen for dark scenes in the light theme. */
  pen?: number;
  haze?: [number, number];
  /** Draw the model once more upside down, for water at y = 0. */
  mirror?: boolean;
  uniforms?: Record<string, number | number[] | Float32Array>;
}

/** Segments for screen-facing strokes. */
export class Strokes {
  n = 0;
  data: Float32Array;
  constructor(room = 400) {
    this.data = new Float32Array(14 * room);
  }
  clear() {
    this.n = 0;
    return this;
  }
  add(points: Vec3[], color: [number, number, number, number], width = 1.4, kind = 0, u0 = 0, u1 = 1) {
    const k = points.length - 1;
    if ((this.n + k) * 14 > this.data.length) {
      const more = new Float32Array((this.n + k) * 28);
      more.set(this.data);
      this.data = more;
    }
    for (let i = 0; i < k; i += 1) {
      const a = points[i], b = points[i + 1];
      this.data.set([a[0], a[1], a[2], b[0], b[1], b[2], u0 + ((u1 - u0) * i) / k, u0 + ((u1 - u0) * (i + 1)) / k, width, kind, ...color], this.n * 14);
      this.n += 1;
    }
    return this;
  }
}
export class Glows {
  n = 0;
  data: Float32Array;
  constructor(room = 200) {
    this.data = new Float32Array(8 * room);
  }
  clear() {
    this.n = 0;
    return this;
  }
  add(at: Vec3, size: number, color: Vec3, gain = 1) {
    if ((this.n + 1) * 8 > this.data.length) {
      const more = new Float32Array(this.data.length * 2);
      more.set(this.data);
      this.data = more;
    }
    this.data.set([at[0], at[1], at[2], size, color[0], color[1], color[2], gain], this.n * 8);
    this.n += 1;
    return this;
  }
}

export function camera(view: View, aspect: number) {
  const { target, yaw, pitch, span, cx, cy } = view, dist = view.dist ?? 34, near = view.near ?? Math.max(0.05, dist * 0.22), far = view.far ?? dist * 5;
  const eye: Vec3 = [
    target[0] + dist * Math.cos(pitch) * Math.sin(yaw),
    target[1] + dist * Math.sin(pitch),
    target[2] + dist * Math.cos(pitch) * Math.cos(yaw),
  ];
  const h = (span * near) / dist, w = h * aspect;
  const p = frustum(-cx * w, (1 - cx) * w, -(1 - cy) * h, cy * h, near, far);
  // Straight down, "up" is whatever lies ahead of the camera.
  const up: Vec3 = pitch > 1.5 ? [-Math.sin(yaw), 0, -Math.cos(yaw)] : [0, 1, 0];
  return { eye, vp: multiply(p, lookAt(eye, target, up)), near, far, dist };
}
export type Camera = ReturnType<typeof camera>;

/** World point to canvas fractions, and its distance from the lens. */
export function locate(vp: Mat4, p: Vec3): [number, number, number] {
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  return [((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w + 1) / 2, (1 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w) / 2, w];
}

/** The same view, scaled and moved so that these points just fill a box on the canvas: left, top, right, bottom as fractions. */
export function fit(view: View, aspect: number, points: Vec3[], [left, top, right, bottom]: [number, number, number, number]): View {
  const { vp } = camera(view, aspect), at = points.map((p) => locate(vp, p)), x = at.map((p) => p[0]), y = at.map((p) => p[1]);
  const x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y), k = Math.max((x1 - x0) / (right - left), (y1 - y0) / (bottom - top));
  return { ...view, span: view.span * k, cx: (left + right) / 2 - ((x0 + x1) / 2 - view.cx) / k, cy: (top + bottom) / 2 - ((y0 + y1) / 2 - view.cy) / k };
}

/** How far a set of points reaches to the left and right, in canvas fractions from the view's centre. */
function reach(view: View, aspect: number, points: Vec3[]) {
  const { vp } = camera(view, aspect), u = points.map((p) => locate(vp, p)[0] - view.cx);
  return [Math.min(...u), Math.max(...u)];
}
/**
 * Keep a model that is being turned between two upright lines: step back as far as
 * needed, then move sideways. `left` and `right` are canvas fractions.
 */
export function contain(view: View, aspect: number, points: Vec3[], left: number, right: number): View {
  const [lo, hi] = reach(view, aspect, points), k = Math.max(1, (hi - lo) / (right - left));
  return { ...view, span: view.span * k, cx: Math.min(right - hi / k, Math.max(left - lo / k, view.cx)) };
}

export interface Chunk {
  /** GLSL pasted into the model shader; see shaders.ts for the hooks. */
  declare?: string;
  cut?: string;
  inkcut?: string;
  inkpen?: string;
  dress?: string;
  air?: string;
  /** How solid a surface is, 0–1. */
  veil?: string;
  studio?: boolean;
  /** The scene's own room for STUDIO surfaces: env() and bounce(). */
  sky?: string;
}

/** A pass the scene draws itself, after the solids. */
export type Pass = (stage: { camera: Camera; shot: Shot; width: number; height: number; px: number }) => void;
export interface Passes {
  /** Before the solids, opaque. */
  under?: Pass;
  /** After the solids, blended. */
  over?: Pass;
  /** What the scene's own solids add to the shadow map, seen through this matrix. */
  shade?(light: Mat4): void;
  /** Print into this instead of onto the canvas, for someone who works on the picture further. */
  into?: WebGLFramebuffer;
}

type Bytes = ArrayBufferView<ArrayBuffer>;

export function createStudio(canvas: HTMLCanvasElement, chunk: Chunk = {}, capture = false) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, preserveDrawingBuffer: capture });
  if (!context) throw new Error('WebGL2 is not available');
  const gl: WebGL2RenderingContext = context;

  // ---- programs -----------------------------------------------------------
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const pending: { p: WebGLProgram; check(): void }[] = [];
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
    pending.push({
      p,
      check() {
        if (gl.getProgramParameter(p, gl.LINK_STATUS)) return;
        throw new Error(gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p) || 'link failed');
      },
    });
    return { p, u };
  };
  const programs = {
    model: program(MODEL_VS, model(chunk)),
    depth: program(MODEL_VS, DEPTH_FS.replace('//DECLARE', chunk.declare ?? '').replace('//CUT', chunk.cut ?? 'bool cutaway(){return false;}')),
    ink: program(INK_VS, ink(chunk)),
    stroke: program(STROKE_VS, STROKE_FS),
    glow: program(GLOW_VS, GLOW_FS),
    print: program(QUAD_VS, PRINT_FS),
  };
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  let ready = false;
  const compiled = () => {
    if (ready) return true;
    if (parallel && !pending.every((x) => gl.getProgramParameter(x.p, parallel.COMPLETION_STATUS_KHR))) return false;
    pending.forEach((x) => x.check());
    ready = true;
    return true;
  };

  // ---- geometry -----------------------------------------------------------
  const attribute = (slot: number, data: Bytes, size: number, type: number, normalised: boolean) => {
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
  const part = (s: Sheet): Part => ({
    solid: {
      vao: vao(() => {
        attribute(0, s.position as Bytes, 3, gl.FLOAT, false);
        attribute(1, s.normal as Bytes, 4, s.normal instanceof Int16Array ? gl.SHORT : gl.BYTE, true);
        attribute(2, s.color as Bytes, 4, gl.UNSIGNED_BYTE, true);
        if (!s.index) return;
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.index as Bytes, gl.STATIC_DRAW);
      }),
      count: s.index?.length ?? s.position.length / 3,
      indexed: !!s.index,
    },
    ink: {
      vao: vao(() => {
        attribute(0, s.linePosition as Bytes, 3, gl.FLOAT, false);
        attribute(1, s.lineColor as Bytes, 4, gl.UNSIGNED_BYTE, true);
      }),
      count: s.linePosition.length / 3,
    },
  });
  const instanced = (layout: [number, number, number][], stride: number) => {
    const buffer = gl.createBuffer()!;
    return {
      buffer,
      vao: vao(() => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        for (const [slot, size, offset] of layout) {
          gl.enableVertexAttribArray(slot);
          gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride, offset);
          gl.vertexAttribDivisor(slot, 1);
        }
      }),
    };
  };
  const strokes = instanced([[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]], 56);
  const glows = instanced([[0, 4, 0], [1, 4, 16]], 32);
  const empty = gl.createVertexArray()!;
  const draw = (m: Mesh, mode: number = gl.TRIANGLES) => {
    if (!m.count) return;
    gl.bindVertexArray(m.vao);
    if (m.indexed) gl.drawElements(mode, m.count, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(mode, 0, m.count);
  };

  // ---- targets ------------------------------------------------------------
  const SHADOW = 2048;
  const texture = (w: number, h: number, format: number, filter: number) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  /** Texture from a picture or canvas. */
  const picture = (source: TexImageSource, options: { mip?: boolean; repeat?: boolean; format?: number; srgb?: boolean } = {}) => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (options.mip) gl.generateMipmap(gl.TEXTURE_2D);
    const wrap = options.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, options.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (options.mip && sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number));
    return t;
  };
  const shadowMap = texture(SHADOW, SHADOW, gl.DEPTH_COMPONENT24, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const shadowTarget = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowMap, 0);
  gl.drawBuffers([gl.NONE]);

  let W = 0, H = 0, ratio = 1, light = new Float32Array(16) as Mat4, shadowed = false;
  let targets: { free(): void; sample: WebGLFramebuffer; resolve: WebGLFramebuffer; color: WebGLTexture; depth: WebGLTexture } | null = null;
  // The mirror image: half size, made when a scene first asks for it.
  let glass: { w: number; h: number; buffer: WebGLFramebuffer; color: WebGLTexture; free(): void } | null = null;
  const blank = texture(1, 1, gl.RGBA8, gl.LINEAR);
  function pane() {
    const w = Math.max(2, W >> 1), h = Math.max(2, H >> 1);
    if (glass?.w === w && glass.h === h) return glass;
    glass?.free();
    const color = texture(w, h, gl.RGBA8, gl.LINEAR), store = gl.createRenderbuffer()!, buffer = gl.createFramebuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, store);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store);
    return (glass = { w, h, buffer, color, free() { gl.deleteTexture(color); gl.deleteRenderbuffer(store); gl.deleteFramebuffer(buffer); } });
  }

  function allocate() {
    targets?.free();
    const color = texture(W, H, gl.RGBA8, gl.LINEAR), depth = texture(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST);
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const buffers: WebGLRenderbuffer[] = [];
    const store = (format: number) => {
      const r = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, W, H);
      buffers.push(r);
      return r;
    };
    const sample = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sample);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store(gl.RGBA8));
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, store(gl.DEPTH_COMPONENT24));
    const resolve = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, resolve);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    targets = {
      sample, resolve, color, depth,
      free() {
        for (const t of [color, depth]) gl.deleteTexture(t);
        for (const f of [sample, resolve]) gl.deleteFramebuffer(f);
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

  /** Uniforms the scene adds, sent by their length. */
  const extra = (u: (name: string) => WebGLUniformLocation | null, values: Shot['uniforms']) => {
    for (const [name, v] of Object.entries(values ?? {})) {
      const at = u(name);
      if (!at) continue;
      if (typeof v === 'number') gl.uniform1f(at, v);
      else if (v.length === 16) gl.uniformMatrix4fv(at, false, v as Float32Array);
      else if (v.length === 2) gl.uniform2fv(at, v);
      else if (v.length === 3) gl.uniform3fv(at, v);
      else if (v.length === 4) gl.uniform4fv(at, v);
      // A long list is one of vec4s: single numbers would each take up as much room.
      else if (v.length > 16) gl.uniform4fv(at, v);
      else gl.uniform1fv(at, v);
    }
  };
  /** Extra textures, bound from unit 2 up for every model draw. */
  const textures = new Map<string, WebGLTexture>();
  const bind = (u: (name: string) => WebGLUniformLocation | null) => {
    let unit = 2;
    for (const [name, t] of textures) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u(name), unit);
      unit += 1;
    }
  };

  function render(f: Shot, passes: Passes = {}) {
    if (!targets || !compiled()) return null;
    const cam = camera(f.view, W / H), { vp, eye, near, far, dist } = cam;
    const haze = f.haze ?? [1e5, 2e5];
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    if (f.shadow || !shadowed) {
      shadowed = true;
      const { dir, at, reach, deep } = f.sun, d = normalize(dir);
      const from: Vec3 = [at[0] + d[0] * deep, at[1] + d[1] * deep, at[2] + d[2] * deep];
      light = multiply(ortho(-reach, reach, -reach, reach, 0.1, deep * 2), lookAt(from, at, Math.abs(d[1]) > 0.98 ? [0, 0, -1] : [0, 1, 0]));
      const s = programs.depth;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(s.p);
      gl.uniformMatrix4fv(s.u('u_vp'), false, light);
      gl.uniformMatrix4fv(s.u('u_light'), false, light);
      gl.uniform1f(s.u('u_time'), f.time);
      extra(s.u, f.uniforms);
      bind(s.u);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.6, 2);
      for (const item of f.items) {
        if (item.hidden || item.shade === false) continue;
        gl.uniformMatrix4fv(s.u('u_model'), false, item.at);
        draw(item.part.solid);
      }
      passes.shade?.(light);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    const solids = (matrix: Mat4, clip: number, from: Vec3) => {
      const s = programs.model;
      gl.useProgram(s.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowMap);
      gl.uniform1i(s.u('u_shadow'), 0);
      bind(s.u);
      gl.uniformMatrix4fv(s.u('u_vp'), false, matrix);
      gl.uniformMatrix4fv(s.u('u_light'), false, light);
      gl.uniform3fv(s.u('u_sun'), normalize(f.sun.dir));
      gl.uniform3fv(s.u('u_sunlight'), f.sun.light);
      gl.uniform3fv(s.u('u_eye'), from);
      gl.uniform1f(s.u('u_soft'), f.sun.soft ?? 2);
      gl.uniform1f(s.u('u_night'), f.night);
      gl.uniform1f(s.u('u_time'), f.time);
      gl.uniform1f(s.u('u_clip'), clip);
      extra(s.u, f.uniforms);
      for (const item of f.items) {
        if (item.hidden || (clip && item.mirror === false)) continue;
        gl.uniform4fv(s.u('u_tint'), item.tint ?? [0, 0, 0, 0]);
        gl.uniformMatrix4fv(s.u('u_model'), false, item.at);
        draw(item.part.solid);
      }
    };
    gl.clearColor(0, 0, 0, 0);
    if (f.mirror) {
      const p = pane();
      gl.bindFramebuffer(gl.FRAMEBUFFER, p.buffer);
      gl.viewport(0, 0, p.w, p.h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      solids(multiply(vp, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])), 1, [eye[0], -eye[1], eye[2]]);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.sample);
    gl.viewport(0, 0, W, H);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const stage = { camera: cam, shot: f, width: W, height: H, px: ratio };
    passes.under?.(stage);

    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    solids(vp, 0, eye);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    passes.over?.(stage);

    gl.depthMask(false);
    const edge = f.edge ?? 1;
    if (edge > 0.01) {
      const p = programs.ink;
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.u('u_vp'), false, vp);
      gl.uniform1f(p.u('u_night'), Math.max(f.night, f.pen ?? 0));
      gl.uniform1f(p.u('u_time'), f.time);
      gl.uniform2fv(p.u('u_haze'), haze);
      extra(p.u, f.uniforms);
      for (const item of f.items) {
        const k = (item.ink ?? 1) * edge;
        if (item.hidden || k < 0.01) continue;
        gl.uniform1f(p.u('u_ink'), k);
        gl.uniformMatrix4fv(p.u('u_model'), false, item.at);
        draw(item.part.ink, gl.LINES);
      }
    }

    if (f.strokes?.n) {
      const k = programs.stroke;
      gl.useProgram(k.p);
      gl.uniformMatrix4fv(k.u('u_vp'), false, vp);
      gl.uniform2f(k.u('u_size'), W, H);
      gl.uniform1f(k.u('u_px'), ratio);
      gl.uniform1f(k.u('u_night'), Math.max(f.night, f.pen ?? 0));
      gl.uniform1f(k.u('u_time'), f.time);
      gl.bindBuffer(gl.ARRAY_BUFFER, strokes.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, f.strokes.data.subarray(0, f.strokes.n * 14) as Bytes, gl.DYNAMIC_DRAW);
      gl.bindVertexArray(strokes.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.strokes.n);
    }
    if (f.glows?.n) {
      const g = programs.glow;
      gl.useProgram(g.p);
      gl.uniformMatrix4fv(g.u('u_vp'), false, vp);
      gl.uniform2f(g.u('u_size'), W, H);
      gl.uniform1f(g.u('u_unit'), (H / f.view.span) * dist);
      gl.bindBuffer(gl.ARRAY_BUFFER, glows.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, f.glows.data.subarray(0, f.glows.n * 8) as Bytes, gl.DYNAMIC_DRAW);
      gl.bindVertexArray(glows.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.glows.n);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.sample);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.resolve);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);

    const q = programs.print;
    gl.bindFramebuffer(gl.FRAMEBUFFER, passes.into ?? null);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(q.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, targets.color);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, targets.depth);
    gl.uniform1i(q.u('u_color'), 0);
    gl.uniform1i(q.u('u_depth'), 1);
    gl.uniform2f(q.u('u_size'), W, H);
    gl.uniform2f(q.u('u_clipz'), near, far);
    gl.uniform2fv(q.u('u_haze'), haze);
    gl.uniform4f(q.u('u_fadeX'), ...f.fade.x);
    gl.uniform4f(q.u('u_fadeY'), ...f.fade.y);
    gl.uniform1f(q.u('u_px'), ratio);
    gl.uniform1f(q.u('u_unit'), H / f.view.span);
    gl.uniform1f(q.u('u_dist'), dist);
    gl.uniform1f(q.u('u_night'), f.night);
    gl.uniform1f(q.u('u_pen'), f.pen ?? 0);
    gl.uniform1f(q.u('u_shift'), f.shift);
    gl.uniform1f(q.u('u_line'), f.line ?? 1);
    gl.uniform1f(q.u('u_ao'), f.ao ?? 1);
    gl.uniform1f(q.u('u_reach'), f.reach ?? 1);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return cam;
  }

  return {
    gl, program, part, vao, attribute, picture, texture, textures, draw, empty, resize, render, compiled,
    get shadowMap() { return shadowMap; },
    /** Depth of the last frame, at full size. */
    get depth() { return targets!.depth; },
    get lightMatrix() { return light; },
    get mirror() { return glass?.color ?? blank; },
    get size() { return [W, H, ratio] as const; },
    dispose() {
      targets?.free();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
export type Studio = ReturnType<typeof createStudio>;
