// The ship of the opening: a long freighter of our own design. Dark machinery under armour plates
// with white ones among them, a house with a lattice mast astern, stacks of machinery amidships, an
// open truss forward that carries containers, and a wedge of a bow. Three engines astern and one in
// each pod. Only render-opening.mjs draws it, from behind, as the opening's camera sees it; visitors
// get the picture, so it may be as detailed as it likes.
//
// The road runs along −z at y = 0 and the ship floats above it: its stern at z = 0, its bow ahead.
import type { Looks } from '../../src/explore/kit/player';
import { Pen } from '../../src/explore/kit/pen';
import type { Point } from '../../src/explore/kit/pen';
import type { Chunk, Shot } from '../../src/explore/kit/studio';
import { add, cross, length, lerp3, normalize, random, scale, sub } from '../../src/scene/math';
import type { Vec3 } from '../../src/scene/math';

/** Materials of the ship's own shader. */
const S = { hull: 24, dark: 25, paint: 26, core: 27, lamp: 28, red: 29, green: 30, strobe: 31, strip: 32, windows: 33, box: 34, coat: 35, white: 36, vent: 37, hazard: 38, hall: 39 } as const;
const GRAPHITE = 0x2a3036, IRON = 0x3c444b, STEEL = 0x6e777e, PALE = 0xb8bec2, WHITE = 0xe8e8e2, YELLOW = 0xe8b400, RUST = 0x7a4a26, LIGHT = 0xffffff, RED = 0xff3020, GLASS = 0x10141a;

/** The keel of the engine block above the road. */
const B = 1;
/** Sections, keel to deck: the engine block astern, the hull amidships, the spine inside the truss. */
const BLOCK: Point[] = [[-0.95, 0], [0.95, 0], [1.2, 0.25], [1.2, 1.45], [0.9, 1.75], [-0.9, 1.75], [-1.2, 1.45], [-1.2, 0.25]];
const MID: Point[] = [[-0.8, 0.12], [0.8, 0.12], [1, 0.32], [1, 1.3], [0.75, 1.55], [-0.75, 1.55], [-1, 1.3], [-1, 0.32]];
const SPINE: Point[] = [[-0.22, 0.6], [0.22, 0.6], [0.32, 0.7], [0.32, 1.02], [0.22, 1.12], [-0.22, 1.12], [-0.32, 1.02], [-0.32, 0.7]];
/** Where the pods hang: across, up, their radius. */
const POD = [1.86, B + 0.55, 0.42] as const;
/** The engines astern: across, up, size. */
const ENGINES = [[-0.64, B + 0.84, 0.78], [0, B + 0.84, 1], [0.64, B + 0.84, 0.78]] as const;
/** The truss: its first frame, the length of a bay, how many, and its corners (half width, bottom, top) at the first and last frame. */
const TRUSS = { z: -6.6, bay: 0.85, bays: 7, near: [1, 0.18, 1.56], far: [0.84, 0.3, 1.44] } as const;
/** The lattice mast on the house: where it stands and how high it reaches. */
const MAST = { x: 0, z: -1.85, top: B + 4.3 } as const;
/** Where the bow starts, at the end of the truss. */
const BOW = TRUSS.z - TRUSS.bays * TRUSS.bay + 0.05;
/** The windows of the hall in the bow, down both its flanks: from and to what height, and where along. */
const HALL = [1.8, 2.14] as const, ALONG = [BOW - 0.1, BOW - 1.1, BOW - 2.05] as const;
/** Its mullions: how far apart they stand, and how thick they are. */
const MULLION = [0.085, 0.012] as const;
/** A point on a flank of the bow, `out` off it: s −1 to port, 1 to starboard. */
const flank = (s: number, z: number, y: number, out = 0.004): Vec3 => {
  const t = (BOW - z) / 1.1;
  return [s * ((t <= 1 ? 0.92 - 0.12 * t : 0.8 - 0.3 * (t - 1)) + out), y, z];
};

/** The points the opening lights up, in this world. */
export const MARKS = {
  /** Mouths of the engines astern, then those of the pods. */
  engines: ENGINES.map(([x, y, k]) => [x, y, -0.3 + 0.52 * k]) as Vec3[],
  pods: [-1, 1].map((s) => [s * POD[0], POD[1], 0.15 + 0.52 * 0.7]) as Vec3[],
  /** Red to port, green to starboard, white at the top of the mast and the tails of the pods. */
  red: [[-POD[0] - POD[2] - 0.012, POD[1] + 0.12, -3.9]] as Vec3[],
  green: [[POD[0] + POD[2] + 0.012, POD[1] + 0.12, -3.9]] as Vec3[],
  strobes: [[MAST.x, MAST.top + 0.03, MAST.z], [-POD[0], POD[1] + POD[2] + 0.03, 0.02], [POD[0], POD[1] + POD[2] + 0.03, 0.02]] as Vec3[],
};

export const LOOKS: Looks = {
  wide: { w: 9, h: 6, x: 0.5, y: 0.55, yaw: -0.35, pitch: 0.28, dist: 24, near: 2, far: 80, target: [0, 1.6, -6.5] },
  tall: { w: 9, h: 6, x: 0.5, y: 0.55, yaw: -0.35, pitch: 0.28, dist: 24, near: 2, far: 80, target: [0, 1.6, -6.5] },
};

/** Light from the end of the road: ahead, above, a little to port. The shadow map covers the ship. */
export const SUN: Shot['sun'] = { dir: [-0.35, 0.62, -0.7], light: [1.55, 1.42, 1.2], at: [0, 2, -7], reach: 9.5, deep: 30, soft: 1.6 };

/**
 * Space round the ship: dark blue, the light at the end of the road straight ahead, the gold of the
 * road far below. Plates of paint in two sizes with their seams, dark machinery, glass lit window
 * by window, ribbed containers, vents, hazard stripes, and lights.
 */
export const CHUNK: Chunk = {
  studio: true,
  sky: `
vec3 env(vec3 d,float rough){
  vec3 c=mix(vec3(.006,.008,.018),vec3(.022,.03,.07),smoothstep(-.3,.9,d.y));
  float a=max(dot(d,normalize(vec3(-.15,.12,-1.))),0.);
  c+=vec3(1.,.86,.62)*(pow(a,mix(200.,4.,rough))*mix(6.,.5,rough)+pow(a,4.)*.3);
  c+=vec3(1.,.7,.3)*smoothstep(0.,-.6,d.y)*.2;
  return c;
}
vec3 bounce(vec3 n){
  vec3 c=mix(vec3(.012,.015,.03),vec3(.05,.06,.12),n.y*.5+.5);
  c+=vec3(.5,.36,.18)*max(-n.y,0.)*.35;
  c+=vec3(.4,.33,.25)*max(-n.z,0.)*.2;
  // A cool light from behind, enough to read the stern by
  c+=vec3(.2,.25,.38)*max(n.z,0.)*.9;
  return c;
}`,
  dress: `
void dress(inout Surf s,inout vec3 n,vec3 view){
  if(v_m<24)return;
  vec3 q=v_o,an=abs(v_on);
  // Across a face: along the ship and up it, or along and across it, or across and up at the ends
  vec2 g=an.z>.6?q.xy:an.y>.6?vec2(q.z,q.x):vec2(q.z,q.y);
  if(v_m==24||v_m==36){
    // Plates: a grid, each cell split once where it likes, each plate a shade of its own
    vec2 p=g/vec2(.38,.22),c=floor(p),f=fract(p);
    float r=h21(c+.5),cut=.3+.4*h21(c+3.5),across=step(.5,r);
    vec2 part=across>.5?vec2(step(cut,f.x),0.):vec2(0.,step(cut,f.y));
    float id=h21(c*1.7+part*5.3+11.5),seam=max(max(rule(p.x,.8),rule(p.y,.8)),rule(across>.5?p.x-cut:p.y-cut,.7));
    // Smaller panels inside some plates; in others a hatch, inset in the middle of the plate
    float inner=h21(c+part*2.1+7.5);
    if(inner<.42)seam=max(seam,.5*max(rule(p.x*4.,.5),rule(p.y*3.,.5)));
    else if(inner>.86){
      vec2 lo=vec2(across>.5&&part.x>.5?cut:0.,across<.5&&part.y>.5?cut:0.),hi=vec2(across>.5&&part.x<.5?cut:1.,across<.5&&part.y<.5?cut:1.);
      vec2 d=abs(f-(lo+hi)*.5)/((hi-lo)*.32);
      seam=max(seam,.75*rule(max(d.x,d.y),.6)*step(max(d.x,d.y),1.5));
    }
    // Paint goes on by fields of a dozen plates, and a plate of another shade here and there
    float zone=h21(floor(g/vec2(1.52,.66))+17.5);
    vec3 t=zone<.62?vec3(.044,.048,.055):zone<.86?vec3(.075,.082,.09):vec3(.55,.56,.54);
    if(id>.93)t=zone<.86?vec3(.13,.14,.15):vec3(.3,.31,.3);
    if(v_m==36)t=vec3(.62,.63,.61)*(.86+.2*id);
    // Wear, in streaks along the ship
    float wear=vn(g*vec2(1.1,9.))*.65+vn(g*vec2(6.,2.5)+3.)*.35;
    s.tint=t*(.88+.24*h21(c+part+2.5))*(.8+.32*wear)*(1.-.62*seam);
    s.rough=.42+.2*id;s.metal=v_m==36?0.:.3;s.coat=.25;
  }else if(v_m==25){s.rough=.45;s.metal=.55;s.coat=0.;s.tint*=.85+.3*h21(floor(g*6.)+.5);}
  else if(v_m==26){s.rough=.38;s.metal=0.;s.coat=.4;}
  else if(v_m==33){
    // A band of glass, lit window by window; its colour tells one band from another
    float id=dot(floor(v_c*255.+.5),vec3(1.,7.,13.)),u=an.z>.6?q.x:q.z,k=floor(u/.055);
    s.rough=.12;s.metal=0.;s.coat=.8;s.tint=vec3(.014,.02,.034);
    if(fract(u/.055)<.5&&h21(vec2(k,id))>.42)s.glow+=vec3(1.,.64,.32)*mix(.7,1.4,h21(vec2(k,id+5.)));
  }else if(v_m==34){s.rough=.55;s.metal=.1;s.coat=.1;s.tint*=(1.-.32*rule((an.z>.6?q.x:q.z)/.045,.8))*(.85+.3*h21(floor(q.xz*3.)+.5));}
  else if(v_m==35){s.rough=.46;s.metal=.2;s.coat=.2;float k=h21(floor(q.xz*11.)+floor(q.y*11.)+.5);s.tint*=(.82+.36*k)*(1.-.4*step(.55,k)*max(rule(g.x/.06,.5),rule(g.y/.045,.5)));}
  else if(v_m==37){s.rough=.5;s.metal=.4;s.coat=0.;s.tint*=1.-.75*rule(g.x/.022,.9);}
  else if(v_m==38){float k=step(.5,fract((g.x+g.y)/.1));s.tint=mix(vec3(.02,.02,.022),vec3(.75,.48,0.),k);s.rough=.4;s.metal=0.;s.coat=.3;}
  else if(v_m==39){
    // The windows of the hall in the bow: tall panes between mullions, a transom high up, and behind them
    // the hall with its lights down, brightest along its floor. The arrival turns them up.
    float u=q.z/${MULLION[0]},k=clamp((q.y-${HALL[0]})/${HALL[1] - HALL[0]},0.,1.),m=max(rule(u,1.1),rule(k*3.,.8)*step(.5,k));
    s.rough=.08;s.metal=0.;s.coat=.9;s.tint=vec3(.02,.026,.036);s.lit=.3;
    s.glow+=vec3(.5,.66,1.)*mix(.16,.07,k)*(1.-m)*(.9+.2*h21(vec2(floor(u),3.)));
  }
  else{
    vec3 e=v_m==27?s.tint*5.:v_m==28?vec3(1.,.78,.5)*3.:v_m==29?vec3(1.,.05,.02)*2.6:v_m==30?vec3(.1,1.,.4)*5.:v_m==31?vec3(1.)*7.:vec3(.3,.9,1.)*3.5;
    s.glow+=e;s.tint*=.05;s.lit=0.;s.coat=0.;s.metal=0.;
  }
  // The engines light the stern round them
  if(v_m<27||v_m>32){
    vec2 e=q.xy;
    float d=min(min(length(e-vec2(0.,1.84)),length(e-vec2(.64,1.84))),length(e-vec2(-.64,1.84)));
    d=min(d,min(length(e-vec2(1.86,1.55)),length(e-vec2(-1.86,1.55)))+.12);
    s.glow+=s.tint*vec3(.3,.55,1.)*1.8*smoothstep(-.7,.05,q.z)*exp(-max(d-.22,0.)*4.);
  }
}`,
  inkpen: 'vec3 pen(vec3 c){return vec3(.02,.024,.03);}',
};

/** The panes of the hall to port, aft to fore: where each starts and ends along the ship, between its posts and mullions. */
const PANES = (() => {
  const [gap, thick] = MULLION, from = ALONG[0] - 0.015, to = ALONG[2] + 0.015, cuts = [from];
  for (let n = Math.ceil(from / gap); n * gap > to + gap / 4; n -= 1) if (n * gap < from - gap / 4) cuts.push(n * gap + thick / 2, n * gap - thick / 2);
  cuts.push(to);
  return cuts.flatMap((z, i) => (i % 2 ? [] : [[z, cuts[i + 1]] as const]));
})();

/**
 * The points the arrival lights up, in this world. The panes of the hall to port, four points to a pane:
 * the foot and the head of its after edge, then those of its fore edge. The lights it can see.
 */
export const ARRIVAL_MARKS = {
  hall: PANES.flatMap(([a, b]) => [flank(-1, a, HALL[0]), flank(-1, a, HALL[1]), flank(-1, b, HALL[0]), flank(-1, b, HALL[1])]),
  red: MARKS.red,
  strobes: MARKS.strobes.slice(0, 2),
  nose: [[0, B + 1, BOW - 3.25]] as Vec3[],
  engines: [...MARKS.engines, ...MARKS.pods],
};

/**
 * The ship arriving at the earth, for render-arrival.mjs: seen from ahead, the sun to the right of the
 * camera and a little behind it, the earth below and beyond. Its blue comes up from underneath.
 */
export const ARRIVAL_SUN: Shot['sun'] = { dir: [-0.62, 0.5, -0.6], light: [1.62, 1.52, 1.4], at: [0, 2, -7.6], reach: 9.8, deep: 30, soft: 1.4 };
export const ARRIVAL_CHUNK: Chunk = {
  ...CHUNK,
  sky: `
vec3 env(vec3 d,float rough){
  vec3 c=vec3(.004,.006,.014),sun=normalize(vec3(-.62,.5,-.6));
  float e=smoothstep(-.02,-.32,d.y),a=max(dot(d,sun),0.);
  c=mix(c,vec3(.05,.13,.3)*(.45+.55*max(dot(normalize(vec3(d.x,0.,d.z)+1e-4),normalize(vec3(-.62,0.,-.6))),0.)),e);
  c+=vec3(1.,.95,.86)*(pow(a,mix(300.,5.,rough))*mix(7.,.5,rough)+pow(a,4.)*.25);
  return c;
}
vec3 bounce(vec3 n){
  vec3 c=vec3(.01,.013,.026);
  c+=vec3(.07,.16,.34)*max(-n.y,0.)*.9;
  c+=vec3(.03,.04,.07)*max(n.y,0.)*.4;
  c+=vec3(.06,.07,.09)*max(-n.x,0.)*.35;
  return c;
}`,
};

type Ring = Point[];
/** A section in place: narrowed by sx across and sy up and down about its middle, its keel raised by dy. */
const ring = (shape: Point[], sx = 1, sy = sx, dy = 0): Ring => {
  const lo = Math.min(...shape.map((p) => p[1])), hi = Math.max(...shape.map((p) => p[1])), mid = (lo + hi) / 2;
  return shape.map(([x, y]) => [x * sx, B + dy + mid + (y - mid) * sy]);
};
/** A ring of n corners, a flat side on top, counter-clockwise like the sections. */
const ngon = (r: number, cx: number, cy: number, n = 8): Ring => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [cx - Math.sin(a) * r, cy - Math.cos(a) * r]; });
/** A box with chamfered edges along z, from its bottom at y. */
const crate = (w: number, h: number, c: number, x: number, y: number): Ring => [[x - w / 2 + c, y], [x + w / 2 - c, y], [x + w / 2, y + c], [x + w / 2, y + h - c], [x + w / 2 - c, y + h], [x - w / 2 + c, y + h], [x - w / 2, y + h - c], [x - w / 2, y + c]];

/** Rings of as many corners each, at depths z, joined by flat faces; the ends closed if asked. */
function loft(pen: Pen, rings: [number, Ring][], color: number | number[], mat: number | number[], caps: [number, number] | null = null, capMat: number = S.dark) {
  for (let i = 0; i < rings.length - 1; i += 1) {
    const [za, a] = rings[i], [zb, b] = rings[i + 1], c = Array.isArray(color) ? color[i] : color, m = Array.isArray(mat) ? mat[i] : mat;
    for (let j = 0; j < a.length; j += 1) {
      const k = (j + 1) % a.length;
      pen.quad([a[j][0], a[j][1], za], [a[k][0], a[k][1], za], [b[k][0], b[k][1], zb], [b[j][0], b[j][1], zb], c, m);
    }
  }
  if (caps) for (const [i, c] of [[0, caps[0]], [rings.length - 1, caps[1]]]) if (c >= 0) pen.poly(rings[i][1].map(([x, y]) => [x, y, rings[i][0]]), c, capMat);
}
/** A box from z0 to z1, closed at both ends. */
const box = (pen: Pen, w: number, h: number, c: number, x: number, y: number, z0: number, z1: number, color: number, mat: number) => loft(pen, [[z0, crate(w, h, c, x, y)], [z1, crate(w, h, c, x, y)]], color, mat, [color, color], mat);

/** A face to build on: o its corner, u along it, v across it, n out of it. */
interface Frame { o: Vec3; u: Vec3; v: Vec3; n: Vec3 }
const P = (f: Frame, u: number, v: number, h: number): Vec3 => [0, 1, 2].map((i) => f.o[i] + f.u[i] * u + f.v[i] * v + f.n[i] * h) as Vec3;
/** The face of a section from corner j to the next, from z0 ahead; u runs ahead, v from corner j. */
function face(r: Ring, j: number, z0: number): Frame & { width: number } {
  const a = r[j], b = r[(j + 1) % r.length], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]);
  return { o: [a[0], a[1], z0], u: [0, 0, -1], v: [d[0] / l, d[1] / l, 0], n: [d[1] / l, -d[0] / l, 0], width: l };
}
/** A box standing on a face: u0–u1 along it, v0–v1 across, h0–h1 off it. */
function obox(pen: Pen, f: Frame, u0: number, u1: number, v0: number, v1: number, h0: number, h1: number, color: number, mat: number, under = false) {
  const t = [P(f, u0, v0, h1), P(f, u1, v0, h1), P(f, u1, v1, h1), P(f, u0, v1, h1)], b = [P(f, u0, v0, h0), P(f, u1, v0, h0), P(f, u1, v1, h0), P(f, u0, v1, h0)];
  pen.quad(t[0], t[1], t[2], t[3], color, mat);
  for (let i = 0; i < 4; i += 1) { const j = (i + 1) % 4; pen.quad(b[i], b[j], t[j], t[i], color, mat); }
  if (under) pen.quad(b[3], b[2], b[1], b[0], color, mat);
}
/** A square beam from a to b. */
function beam(pen: Pen, a: Vec3, b: Vec3, w: number, color: number = GRAPHITE, mat: number = S.dark) {
  const d = sub(b, a), l = length(d), u = normalize(d);
  let v = cross([0, 1, 0], u);
  if (length(v) < 1e-3) v = cross([1, 0, 0], u);
  v = normalize(v);
  obox(pen, { o: a, u, v, n: cross(u, v) }, 0, l, -w / 2, w / 2, -w / 2, w / 2, color, mat, true);
}

/** How a face is covered with machinery: cells between min and max, boxes up to tall, a share left bare. */
interface Cover { min: number; max: number; tall: number; tones: number[]; bare: number; rnd: () => number }
/** Cuts a part of a face into cells and puts a piece of machinery on each: a box, a box on a box, a vent, pipes. */
function greeble(pen: Pen, f: Frame, u0: number, u1: number, v0: number, v1: number, g: Cover, depth = 0) {
  const du = u1 - u0, dv = v1 - v0, r = g.rnd;
  if (du <= 0 || dv <= 0) return;
  if (du > g.max || dv > g.max || (depth < 6 && Math.max(du, dv) > g.min * 2.2 && r() < 0.7)) {
    if (du >= dv) {
      const c = u0 + du * (0.25 + r() * 0.5);
      greeble(pen, f, u0, c, v0, v1, g, depth + 1);
      greeble(pen, f, c, u1, v0, v1, g, depth + 1);
    } else {
      const c = v0 + dv * (0.25 + r() * 0.5);
      greeble(pen, f, u0, u1, v0, c, g, depth + 1);
      greeble(pen, f, u0, u1, c, v1, g, depth + 1);
    }
    return;
  }
  const k = (r() - g.bare) / (1 - g.bare), small = Math.min(du, dv), m = small * (0.08 + r() * 0.1), tone = g.tones[Math.floor(r() * g.tones.length)], h = Math.min(g.tall, small * 0.6) * (0.25 + r() * 0.75);
  if (k < 0) return;
  if (k < 0.5) {
    obox(pen, f, u0 + m, u1 - m, v0 + m, v1 - m, 0, h, tone, S.coat);
    // A big box carries smaller machinery of its own
    if (small > g.min * 2.4 && g.min > 0.03) greeble(pen, { o: P(f, u0 + m, v0 + m, h), u: f.u, v: f.v, n: f.n }, 0, du - 2 * m, 0, dv - 2 * m, { ...g, min: g.min * 0.5, max: g.max * 0.4, tall: g.tall * 0.4, bare: Math.max(g.bare, 0.4) }, depth + 1);
  } else if (k < 0.7) {
    const i = small * 0.22;
    obox(pen, f, u0 + m, u1 - m, v0 + m, v1 - m, 0, h * 0.6, tone, S.coat);
    obox(pen, f, u0 + m + i, u1 - m - i, v0 + m + i, v1 - m - i, h * 0.6, h * 1.25, g.tones[Math.floor(r() * g.tones.length)], S.coat);
  } else if (k < 0.85) obox(pen, f, u0 + m, u1 - m, v0 + m, v1 - m, 0, h * 0.45, GRAPHITE, S.vent);
  else {
    const along = du >= dv, n = Math.min(4, Math.max(1, Math.floor(small / 0.05))), pr = Math.min(0.022, small / (n * 2.6));
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n, a = along ? P(f, u0 + m, v0 + dv * t, pr) : P(f, u0 + du * t, v0 + m, pr), b = along ? P(f, u1 - m, v0 + dv * t, pr) : P(f, u0 + du * t, v1 - m, pr);
      pen.pipe([a, b], pr, tone, { mat: S.coat, n: 6 });
    }
  }
}

/** Pipes side by side from a to b, `across` the way they lie apart, clamped every `step`. */
function pipes(pen: Pen, a: Vec3, b: Vec3, across: Vec3, count: number, r: number, color: number = STEEL, step = 0.42) {
  const d = sub(b, a), l = length(d), gap = r * 2.5, half = ((count - 1) / 2) * gap;
  for (let i = 0; i < count; i += 1) {
    const o = scale(across, i * gap - half);
    pen.pipe([add(a, o), add(b, o)], r, color, { mat: S.dark, n: 6 });
  }
  for (let t = step / 2; t < l; t += step) {
    const c = add(a, scale(d, t / l));
    beam(pen, add(c, scale(across, -half - r * 1.5)), add(c, scale(across, half + r * 1.5)), r * 2.4, GRAPHITE);
  }
}
/** A rail h above the line from a to b, with a lower one, on posts every `step`. */
function railing(pen: Pen, a: Vec3, b: Vec3, h = 0.07, step = 0.17, color: number = PALE) {
  const n = Math.max(1, Math.round(length(sub(b, a)) / step)), up = (p: Vec3, k: number): Vec3 => [p[0], p[1] + h * k, p[2]];
  beam(pen, up(a, 1), up(b, 1), 0.008, color);
  beam(pen, up(a, 0.5), up(b, 0.5), 0.005, color);
  for (let i = 0; i <= n; i += 1) { const p = lerp3(a, b, i / n); beam(pen, p, up(p, 1), 0.006, color); }
}
/** A whip aerial h tall with a knob on top. */
const aerial = (pen: Pen, x: number, y: number, z: number, h: number) => { beam(pen, [x, y, z], [x, y + h, z], 0.008, STEEL); box(pen, 0.018, 0.018, 0.004, x, y + h, z + 0.009, z - 0.009, IRON, S.dark); };
/** A small warm lamp. */
const lamp = (pen: Pen, x: number, y: number, z: number, k = 0.018) => box(pen, k, k * 0.7, k * 0.2, x, y, z + k / 2, z - k / 2, LIGHT, S.lamp);

/** An engine bell along +z from (x, y, z), `k` its size: ribbed outside, blue at the rim of its fire, white in the middle. */
function engine(pen: Pen, x: number, y: number, z: number, k: number) {
  const profile: Point[] = [[0.33, 0], [0.33, 0.1], [0.3, 0.12], [0.31, 0.2], [0.34, 0.5], [0.3, 0.52], [0.25, 0.3], [0.2, 0.26], [0.13, 0.255], [0.065, 0.25], [0, 0.3]];
  pen.at(x, y, z, { rx: Math.PI / 2, s: k }, () => {
    pen.turn(profile, [IRON, IRON, STEEL, STEEL, STEEL, GRAPHITE, GRAPHITE, 0x3f7dff, 0xa9d8ff, 0xf6fbff], { n: 48, mats: [S.dark, S.dark, S.dark, S.dark, S.dark, S.dark, S.dark, S.core, S.core, S.core], edge: false });
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2, sa = Math.sin(a), ca = Math.cos(a);
      beam(pen, [sa * 0.318, 0.21, ca * 0.318], [sa * 0.348, 0.47, ca * 0.348], 0.014, GRAPHITE);
    }
  });
}
/** A tank along −z from z0, L long, strapped. */
function tank(pen: Pen, x: number, y: number, z0: number, L: number, r: number, color: number) {
  pen.at(x, y, z0, { rx: -Math.PI / 2 }, () => {
    pen.turn([[0, 0], [r * 0.7, 0], [r, r * 0.4], [r, L - r * 0.4], [r * 0.7, L], [0, L]], color, { n: 24, mat: S.coat, edge: false });
    for (let t = r; t < L - r * 0.5; t += 0.32) pen.turn([[r * 1.04, t], [r * 1.04, t + 0.035]], GRAPHITE, { n: 24, mat: S.dark, edge: false });
  });
}

export function build() {
  const pen = new Pen(), rnd = random(20261),
    cover = (tall: number, bare = 0.28, tones = [GRAPHITE, GRAPHITE, IRON, IRON, STEEL, STEEL, PALE], min = 0.07, max = 0.42): Cover => ({ min, max, tall, tones, bare, rnd });

  // ---- The engine block astern
  const block = ring(BLOCK), long = 3.5;
  loft(pen, [[0, block], [-long, block]], WHITE, S.hull, [-1, IRON]);
  // Machinery over its shoulders and down its sides, and on its deck astern and ahead of the house
  for (const j of [1, 3, 5, 7]) { const f = face(block, j, -0.05); greeble(pen, f, 0, long - 0.1, 0.03, f.width - 0.03, cover(0.08)); }
  for (const j of [2, 6]) { const f = face(block, j, -0.05); greeble(pen, f, 0, long - 0.1, j === 2 ? 0.03 : 0.62, j === 2 ? 0.58 : f.width - 0.03, cover(0.07, 0.35)); }
  {
    const f = face(block, 4, -0.04);
    greeble(pen, f, 0, 0.46, 0.04, f.width - 0.04, cover(0.12, 0.15));
    greeble(pen, f, 2.93, long - 0.06, 0.04, f.width - 0.04, cover(0.14, 0.15));
  }
  // Windows down both sides
  for (const j of [2, 6]) { const f = face(block, j, -0.4); obox(pen, f, 0, 2.7, j === 2 ? 0.74 : 0.42, j === 2 ? 0.78 : 0.46, 0, 0.006, GLASS + j, S.windows); }
  // Pipes down both sides over the windows; a rail and lamps along the deck beside the house
  for (const s of [-1, 1]) {
    pipes(pen, [s * 1.218, B + 1.18, -0.15], [s * 1.218, B + 1.18, -3.35], [0, 1, 0], 3, 0.016);
    railing(pen, [s * 0.885, B + 1.75, -0.5], [s * 0.885, B + 1.75, -2.95]);
    for (let z = -0.62; z > -2.9; z -= 0.56) lamp(pen, s * 0.846, B + 1.758, z);
  }

  // The stern: a frame round a dark recess, three engines in it, machinery and windows over them,
  // hazard stripes under them
  const recess = ring(BLOCK, 0.84, 0.66);
  loft(pen, [[0, block], [0, recess]], WHITE, S.hull);
  loft(pen, [[0, recess], [-0.3, recess]], IRON, S.dark, [-1, IRON]);
  for (const [x, y, k] of ENGINES) engine(pen, x, y, -0.3, k);
  for (const y of [B + 0.4, B + 1.32]) box(pen, 1.7, 0.05, 0.01, 0, y, -0.29, -0.24, STEEL, S.dark);
  const stern: Frame = { o: [0.88, B + 1.47, 0], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] };
  obox(pen, stern, 0.28, 1.48, 0.08, 0.15, 0, 0.008, GLASS, S.windows);
  pipes(pen, [-0.6, B + 1.5, 0.012], [0.6, B + 1.5, 0.012], [0, 1, 0], 2, 0.01, STEEL, 0.3);
  greeble(pen, stern, 0, 0.26, 0.02, 0.26, cover(0.05, 0.1));
  greeble(pen, stern, 1.5, 1.76, 0.02, 0.26, cover(0.05, 0.1));
  obox(pen, { o: [0.9, B + 0.03, 0], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, 0, 1.8, 0, 0.2, 0, 0.012, YELLOW, S.hazard);
  for (const s of [-1, 1]) {
    greeble(pen, { o: [s * 1.02, B + 0.5, 0], u: [0, 1, 0], v: [s, 0, 0], n: [0, 0, 1] }, 0, 0.76, 0.01, 0.16, cover(0.05, 0.15, undefined, 0.05, 0.2));
    box(pen, 0.1, 0.06, 0.01, s * 0.82, B + 1.64, 0.03, 0.002, RED, S.red);
  }

  // ---- The house on the block: three decks stepping back, windows round each, rails, machinery on the roofs
  const top = B + 1.75, decks = [[1.62, 0.42, -0.55, -2.9], [1.24, 0.4, -0.85, -2.75], [0.86, 0.36, -1.15, -2.55]] as const;
  let y = top;
  decks.forEach(([w, h, z0, z1], i) => {
    loft(pen, [[z0, crate(w, h, 0.05, 0, y)], [z1, crate(w, h, 0.05, 0, y)]], WHITE, S.white, [WHITE, WHITE], S.white);
    loft(pen, [[z0 + 0.006, crate(w + 0.012, 0.075, 0.01, 0, y + h * 0.48)], [z1 + 0.25, crate(w + 0.012, 0.075, 0.01, 0, y + h * 0.48)]], GLASS + i + 1, S.windows, [GLASS + i + 1, -1], S.windows);
    // Doors, hatches and vents on its back, under and over the windows
    const back: Frame = { o: [w / 2 - 0.06, y, z0], u: [-1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, light = [PALE, PALE, WHITE, STEEL, IRON];
    greeble(pen, back, 0, w - 0.12, 0.04, h * 0.44, cover(0.025, 0.35, light, 0.05, 0.22));
    greeble(pen, back, 0, w - 0.12, h * 0.48 + 0.09, h - 0.03, cover(0.02, 0.45, light, 0.05, 0.22));
    // A ledge under the windows, and a rail round the roof
    loft(pen, [[z0 + 0.03, crate(w + 0.05, 0.022, 0.005, 0, y + h * 0.4)], [z1 + 0.1, crate(w + 0.05, 0.022, 0.005, 0, y + h * 0.4)]], STEEL, S.dark);
    const roof = y + h, next = decks[i + 1], nw = next ? next[0] : 0, nz0 = next ? next[2] : z1, nz1 = next ? next[3] : z1;
    const corners: Vec3[] = [[-w / 2 + 0.03, roof + 0.07, z0 - 0.03], [w / 2 - 0.03, roof + 0.07, z0 - 0.03], [w / 2 - 0.03, roof + 0.07, z1 + 0.03], [-w / 2 + 0.03, roof + 0.07, z1 + 0.03]];
    corners.forEach((c, k) => beam(pen, c, corners[(k + 1) % 4], 0.012, STEEL));
    for (const c of corners) beam(pen, [c[0], roof, c[2]], c, 0.012, STEEL);
    for (const s of [-1, 1]) for (let z = z0 - 0.2; z > z1 + 0.1; z -= 0.2) beam(pen, [s * (w / 2 - 0.03), roof, z], [s * (w / 2 - 0.03), roof + 0.07, z], 0.006, STEEL);
    const f: Frame = { o: [w / 2, roof, z0], u: [0, 0, -1], v: [-1, 0, 0], n: [0, 1, 0] };
    if (next) {
      greeble(pen, f, 0.05, z0 - nz0 - 0.04, 0.06, w - 0.06, cover(0.09, 0.2));
      greeble(pen, f, z0 - nz0, z0 - nz1, 0.05, (w - nw) / 2 - 0.03, cover(0.07, 0.3));
      greeble(pen, f, z0 - nz0, z0 - nz1, (w + nw) / 2 + 0.03, w - 0.05, cover(0.07, 0.3));
    } else {
      greeble(pen, f, 0.05, 0.5, 0.06, w - 0.06, cover(0.08, 0.25));
      greeble(pen, f, 0.9, z0 - z1 - 0.05, 0.06, w - 0.06, cover(0.08, 0.25));
    }
    for (const s of [-1, 1]) box(pen, 0.04, 0.04, 0.008, s * (w / 2 - 0.03), roof + 0.07, z0 - 0.01, z0 - 0.05, RED, S.red);
    y = roof;
  });
  for (const [x, z, h] of [[-0.3, -1.35, 0.45], [-0.32, -2.3, 0.3], [0.3, -2.35, 0.38]] as const) aerial(pen, x, y, z, h);
  // The mast: three legs braced in rings, a yard with lamps, a radar, a dish on a pole
  const base = y, legs = [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2 + Math.PI; return [Math.sin(a), Math.cos(a)]; });
  const leg = (i: number, t: number): Vec3 => { const r = 0.2 - 0.15 * t; return [MAST.x + legs[i][0] * r, base + (MAST.top - base) * t, MAST.z + legs[i][1] * r]; };
  for (let i = 0; i < 3; i += 1) {
    beam(pen, leg(i, 0), leg(i, 1), 0.022, IRON);
    for (let t = 0; t < 0.95; t += 0.16) {
      beam(pen, leg(i, t), leg((i + 1) % 3, t), 0.011, IRON);
      beam(pen, leg(i, t), leg((i + 1) % 3, Math.min(1, t + 0.16)), 0.009, IRON);
    }
  }
  const yard = base + (MAST.top - base) * 0.72;
  beam(pen, [MAST.x - 0.5, yard, MAST.z], [MAST.x + 0.5, yard, MAST.z], 0.024, IRON);
  for (const s of [-1, 1]) box(pen, 0.04, 0.04, 0.008, MAST.x + s * 0.5, yard + 0.012, MAST.z + 0.02, MAST.z - 0.02, RED, S.red);
  box(pen, 0.5, 0.05, 0.01, MAST.x, base + (MAST.top - base) * 0.45, MAST.z + 0.04, MAST.z - 0.04, STEEL, S.dark);
  box(pen, 0.05, 0.05, 0.01, MAST.x, MAST.top, MAST.z + 0.025, MAST.z - 0.025, LIGHT, S.strobe);
  pen.pipe([[0.3, base, -1.3], [0.3, base + 0.55, -1.3]], 0.016, STEEL, { mat: S.dark, n: 6 });
  pen.at(0.3, base + 0.55, -1.3, { rx: -1.2, s: 0.6 }, () => pen.turn([[0, 0], [0.1, 0.02], [0.17, 0.06], [0.16, 0.07], [0, 0.025]], STEEL, { n: 28, mat: S.coat, edge: false }));

  // ---- Amidships: the hull, stacks of machinery on it, tanks and radiators down its sides
  const mid = ring(MID), m0 = -3.3, m1 = -6.7;
  loft(pen, [[m0, mid], [m1, mid]], WHITE, S.hull, [IRON, IRON]);
  const deck = B + 1.55, stacks = [
    [-0.42, 0.72, 0.36, -3.55, -4.55, GRAPHITE], [0.4, 0.68, 0.5, -3.6, -4.4, WHITE], [-0.38, 0.78, 0.3, -4.7, -5.85, IRON],
    [0.43, 0.6, 0.42, -4.55, -5.5, GRAPHITE], [0.36, 0.74, 0.26, -5.65, -6.55, WHITE], [-0.45, 0.6, 0.46, -6.0, -6.6, STEEL],
  ] as const;
  for (const [x, w, h, z0, z1, color] of stacks) {
    box(pen, w, h, 0.03, x, deck, z0, z1, color, color === WHITE ? S.white : S.coat);
    const f: Frame = { o: [x + w / 2, deck + h, z0], u: [0, 0, -1], v: [-1, 0, 0], n: [0, 1, 0] };
    greeble(pen, f, 0.04, z0 - z1 - 0.04, 0.04, w - 0.04, cover(0.1, 0.2));
    const side: Frame = { o: [x + Math.sign(x) * (w / 2), deck, z0], u: [0, 0, -1], v: [0, 1, 0], n: [Math.sign(x), 0, 0] };
    greeble(pen, side, 0.04, z0 - z1 - 0.04, 0.04, h - 0.04, cover(0.05, 0.3));
  }
  box(pen, 0.44, 0.22, 0.02, -0.42, deck + 0.36, -3.75, -4.3, WHITE, S.white);
  pipes(pen, [0, deck + 0.012, m0 - 0.05], [0, deck + 0.012, m1 + 0.05], [1, 0, 0], 3, 0.011, STEEL, 0.5);
  box(pen, 0.36, 0.2, 0.02, 0.43, deck + 0.42, -4.75, -5.2, YELLOW, S.paint);
  for (const s of [-1, 1]) {
    tank(pen, s * 1.13, B + 0.92, -3.75, 2.5, 0.2, STEEL);
    for (const z of [-4.1, -5.6]) beam(pen, [s * 0.99, B + 0.92, z], [s * 1.1, B + 0.92, z], 0.05, IRON);
    for (let i = 0; i < 4; i += 1) {
      const z = -3.6 - i * 0.72, f: Frame = { o: [s * 1, B + 1.34, z], u: [0, 0, -1], v: [s, 0, 0], n: [0, 1, 0] };
      obox(pen, f, 0, 0.58, 0, 0.52, -0.012, 0.012, GRAPHITE, S.vent, true);
      beam(pen, [s * 1.0, B + 1.34, z - 0.29], [s * 1.5, B + 1.34, z - 0.29], 0.018, STEEL);
    }
    pen.pipe([[s * 1.005, B + 0.32, m0 - 0.05], [s * 1.005, B + 0.32, m1 + 0.05]], 0.016, LIGHT, { mat: S.strip, n: 6 });
  }
  for (const j of [1, 7]) { const f = face(mid, j, m0 - 0.05); greeble(pen, f, 0, m0 - m1 - 0.1, 0.03, f.width - 0.03, cover(0.06, 0.3)); }

  // ---- The keel: machinery under the block and amidships, ribbed, with tanks under it
  box(pen, 1.1, 0.34, 0.08, 0, B - 0.2, -0.4, -6.5, IRON, S.dark);
  for (let z = -0.6; z > -6.4; z -= 0.45) box(pen, 1.16, 0.34, 0.09, 0, B - 0.23, z, z - 0.05, STEEL, S.dark);
  for (const s of [-1, 1]) tank(pen, s * 0.42, B - 0.33, -3.9, 2.3, 0.14, GRAPHITE);

  // ---- The truss forward: frames, four long beams, braces, the spine inside it, and containers
  const corner = (k: number) => { const t = k / TRUSS.bays; return [0, 1, 2].map((i) => TRUSS.near[i] + (TRUSS.far[i] - TRUSS.near[i]) * t); };
  const zk = (k: number) => TRUSS.z - k * TRUSS.bay;
  const spine = ring(SPINE), s0 = TRUSS.z + 0.1, s1 = zk(TRUSS.bays) - 0.1;
  loft(pen, [[s0, spine], [s1, spine]], WHITE, S.hull);
  for (const x of [-0.12, 0, 0.12]) pen.pipe([[x, B + 1.145, s0], [x, B + 1.145, s1]], 0.024, STEEL, { mat: S.dark, n: 8 });
  for (const s of [-1, 1]) railing(pen, [s * 0.21, B + 1.12, s0 - 0.1], [s * 0.21, B + 1.12, s1 + 0.1], 0.06, 0.2, STEEL);
  for (let k = 0; k <= TRUSS.bays; k += 1) {
    const [w, lo, hi] = corner(k), z = zk(k), c: Vec3[] = [[-w, B + lo, z], [w, B + lo, z], [w, B + hi, z], [-w, B + hi, z]];
    c.forEach((p, i) => beam(pen, p, c[(i + 1) % 4], 0.05, GRAPHITE));
    // Struts from the corners to the spine
    for (const p of c) beam(pen, p, [Math.sign(p[0]) * 0.3, p[1] > B + 0.9 ? B + 1.1 : B + 0.62, z], 0.03, IRON);
    for (const s of [-1, 1]) box(pen, 0.035, 0.035, 0.007, s * w, B + hi + 0.045, z + 0.018, z - 0.018, RED, S.red);
    if (k === TRUSS.bays) break;
    const [w2, lo2, hi2] = corner(k + 1), z2 = zk(k + 1), d: Vec3[] = [[-w2, B + lo2, z2], [w2, B + lo2, z2], [w2, B + hi2, z2], [-w2, B + hi2, z2]];
    for (let i = 0; i < 4; i += 1) beam(pen, c[i], d[i], 0.065, IRON);
    // Braces across each side of the bay, turning one way and then the other
    const flip = k % 2 === 0;
    for (const [a, b] of [[0, 3], [1, 2], [3, 2], [0, 1]]) beam(pen, flip ? c[a] : c[b], flip ? d[b] : d[a], 0.028, GRAPHITE);
    // Containers either side of the spine, stacked up to four high, some slots empty
    const inner = 0.36, outer = Math.min(w, w2) - 0.06, tones = [GRAPHITE, IRON, IRON, STEEL, PALE, WHITE, WHITE, YELLOW, RUST, 0x2e4a5a];
    for (const s of [-1, 1]) for (let level = 0; level < 4; level += 1) {
      const y0 = B + Math.max(lo, lo2) + 0.05 + level * 0.32;
      if (y0 + 0.3 > B + Math.min(hi, hi2) - 0.04 || rnd() < 0.18 + k * 0.03) continue;
      box(pen, outer - inner, 0.3, 0.012, (s * (inner + outer)) / 2, y0, z - 0.05, z2 + 0.05, tones[Math.floor(rnd() * tones.length)], S.box);
    }
  }

  // ---- The bow: a wedge, armoured, windows round its bridge, machinery and aerials on top
  const b0 = BOW, bow: [number, Ring][] = [[b0, ring(MID, 0.92, 0.9, 0.02)], [b0 - 1.1, ring(MID, 0.8, 0.8, 0.06)], [b0 - 2.2, ring(MID, 0.5, 0.52, 0.12)], [b0 - 3, ring(MID, 0.18, 0.2, 0.16)], [b0 - 3.22, ring(MID, 0.07, 0.08, 0.17)]];
  loft(pen, bow, WHITE, S.hull, [IRON, IRON]);
  // The hall: a band of tall windows down both flanks, from the truss two thirds of the way to the point, in a dark frame
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i += 1) {
      const [za, zb] = [ALONG[i], ALONG[i + 1]], lo = [flank(s, za, HALL[0]), flank(s, zb, HALL[0])], hi = [flank(s, za, HALL[1]), flank(s, zb, HALL[1])];
      if (s < 0) pen.quad(lo[0], hi[0], hi[1], lo[1], GLASS, S.hall);
      else pen.quad(lo[0], lo[1], hi[1], hi[0], GLASS, S.hall);
      for (const y of [HALL[0] - 0.012, HALL[1] + 0.012]) beam(pen, flank(s, za, y, 0.016), flank(s, zb, y, 0.016), 0.026, IRON);
    }
    for (const z of [ALONG[0], ALONG[2]]) beam(pen, flank(s, z, HALL[0] - 0.024, 0.016), flank(s, z, HALL[1] + 0.024, 0.016), 0.03, IRON);
  }
  lamp(pen, 0, B + 0.99, b0 - 3.24, 0.03);
  for (const j of [3, 5]) { const f = face(bow[1][1], j, b0 - 1.15); obox(pen, f, 0, 0.5, f.width * 0.3, f.width * 0.55, 0, 0.006, GLASS + 9 + j, S.windows); }
  { const f = face(bow[0][1], 4, b0 - 0.02); greeble(pen, f, 0, 1.0, 0.18, f.width - 0.18, cover(0.08, 0.2)); }
  for (const s of [-1, 1]) {
    box(pen, 0.035, 0.035, 0.007, s * 0.6, bow[1][1][4][1] + 0.02, b0 - 1.1, b0 - 1.14, RED, S.red);
    beam(pen, [s * 0.18, bow[1][1][4][1], b0 - 1.4], [s * 0.18, bow[1][1][4][1] + 0.5, b0 - 1.55], 0.014, STEEL);
  }

  // ---- The pods, each on two arms from the engine block: plates, bands, an intake, an engine
  for (const s of [-1, 1]) {
    const [px, py, r] = [s * POD[0], POD[1], POD[2]], pod = (k: number) => ngon(r * k, px, py), arm = Math.abs(px) - r * 0.8 - 1.15;
    loft(pen, [[0.15, pod(0.8)], [0, pod(0.97)], [-0.12, pod(1)], [-4.2, pod(1)], [-4.45, pod(0.86)], [-4.5, pod(0.66)]], [IRON, WHITE, WHITE, IRON, GRAPHITE], [S.dark, S.hull, S.hull, S.dark, S.dark], [GRAPHITE, GRAPHITE]);
    loft(pen, [[-0.18, pod(1.02)], [-0.36, pod(1.02)]], YELLOW, S.paint);
    for (const z of [-1.1, -2.1, -3.1, -3.9]) loft(pen, [[z, pod(1.045)], [z - 0.07, pod(1.045)]], GRAPHITE, S.dark);
    for (const j of [3, 4, 5]) { const f = face(pod(1), j, -0.45); greeble(pen, f, 0, 3.6, 0.02, f.width - 0.02, cover(0.05, 0.35, undefined, 0.05, 0.3)); }
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI; beam(pen, [px + Math.cos(a) * r * 0.62, py + Math.sin(a) * r * 0.62, -4.46], [px - Math.cos(a) * r * 0.62, py - Math.sin(a) * r * 0.62, -4.46], 0.018, STEEL); }
    engine(pen, px, py, 0.15, 0.7);
    pipes(pen, [px + s * (0.924 * r + 0.016), py - 0.07, -0.5], [px + s * (0.924 * r + 0.016), py - 0.07, -3.95], [0, 1, 0], 2, 0.012, STEEL, 0.5);
    for (const [yy, z0, z1] of [[0.42, -0.9, -1.3], [0.72, -2.6, -3.0]] as const) box(pen, arm, 0.1, 0.02, s * (1.15 + arm / 2), B + yy, z0, z1, IRON, S.dark);
    box(pen, arm, 0.05, 0.01, s * (1.15 + arm / 2), B + 0.55, -0.8, -3.1, GRAPHITE, S.dark);
  }
  for (const [[x, yy, z], color, mat] of [[MARKS.red[0], RED, S.red], [MARKS.green[0], 0x30ff60, S.green]] as const) box(pen, 0.04, 0.07, 0.01, x, yy - 0.035, z + 0.06, z - 0.06, color, mat);
  for (const [x, yy, z] of MARKS.strobes.slice(1)) box(pen, 0.05, 0.05, 0.01, x, yy - 0.025, z + 0.025, z - 0.025, LIGHT, S.strobe);

  return pen.finish();
}
