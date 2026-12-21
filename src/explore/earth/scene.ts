// What the earth shows at a moment. The shader draws the shore from a picture of distances,
// lines in the water along it, and a line every 15 degrees. Lights run along the routes, each
// from its first place to its second, at one speed and each at its own time. The sun stands
// behind the reader's left shoulder, wherever they turn the earth.
import { add, clamp, cross, mix, multiply, normalize, pose, scale } from '../../scene/math';
import type { Mat4, Vec3 } from '../../scene/math';
import { Glows } from '../kit/studio';
import type { Chunk, Fade, Item, Shot, Studio, View } from '../kit/studio';
import { MAST, PLACES, R, WAYS } from './globe';
import { BALL, WAY } from './model';
import type { Model } from './model';

export interface State {
  /** The route the reader picked, or -1; how far the others have faded, 0–1; seconds since it was picked. */
  chosen: number;
  focus: number;
  since: number;
}
export const START: State = { chosen: -1, focus: 0, since: 0 };

/** The picture of distances from the shore, see scripts/explore-data.mjs. */
export const shore = async () => createImageBitmap(await (await fetch('/explore/globe-shore.webp')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

const n = (v: number) => v.toFixed(3);
export const CHUNK: Chunk = {
  declare: `uniform sampler2D u_shore;
uniform vec4 u_ways[${WAYS.length}];`,
  dress: `
const float PI=3.14159265;
/** A line every 15 degrees, about a pixel wide, gone where the lines would crowd. f: change of v over a pixel. */
float every15(float v,float f){
  float k=12./PI,q=f*k,d=abs(fract(v*k-.5)-.5)/max(q,1e-5);
  return (1.-smoothstep(.45,1.25,d))*(1.-smoothstep(.12,.36,q));
}
void dress(inout Surf s,inout vec3 n,vec3 view){
  // The ground is read before any branch: its edges need the neighbouring pixels.
  vec3 p=normalize(v_o);
  float lat=asin(clamp(p.y,-1.,1.)),la=atan(p.x,p.z),lb=atan(-p.x,-p.z),fa=fwidth(la),fb=fwidth(lb),fl=fwidth(lat);
  float d=(texture(u_shore,vec2(la/(2.*PI)+.5,clamp(.5-lat/PI,.0005,.9995))).r*255.-128.)/8.,w=max(fwidth(d),1e-3);
  if(v_m==${BALL}){
    n=p;
    float land=smoothstep(-.6,.6,d/w);
    // Two lines in the water along the shore, as on an engraved chart, the outer one fainter
    float sea=max(.36*(1.-smoothstep(.45,1.2,abs(d+2.6)/w)),.18*(1.-smoothstep(.45,1.2,abs(d+6.)/w)))*(1.-land);
    float grid=max(every15(lat,fl),every15(fa<fb?la:lb,min(fa,fb))*smoothstep(1.42,1.3,abs(lat)));
    float edge=1.-smoothstep(.5,1.4,abs(d)/w);
    float ink=max(edge*.85,max(sea,grid*mix(.3,.18,land))),glow=max(edge*.85,max(sea*.5,grid*mix(.3,.18,land)));
    s.tint=pow(mix(vec3(.58,.675,.75),vec3(.9,.895,.86),land),vec3(2.2))*(1.-ink*.8)*.86;
    s.rough=.8;s.metal=0.;s.coat=0.;
    // Some light from all round, so the shadows of the routes stay light
    s.glow+=s.tint*.22*(1.-u_night)+vec3(.035,.042,.05)*land*u_night;
    // The sun on the water
    s.glow+=vec3(1.,.96,.88)*pow(max(dot(reflect(-view,n),u_sun),0.),70.)*(1.-land)*mix(.22,.08,u_night);
    s.glow+=vec3(.72,.83,.9)*glow*u_night*.22+vec3(.3,.5,.9)*pow(1.-max(dot(n,view),0.),3.)*mix(.1,.22,u_night);
  }else if(v_m==${WAY}){
    vec4 r=u_ways[int(v_c.g*${n(255 / 16)})];
    float t=v_c.r,b=(r.x-t)/r.y,lit=r.z;
    float pulse=b>0.&&b<1.?pow(1.-b,1.5):0.;
    s.tint=mix(vec3(.2,.22,.24),vec3(1.,.69,0.),min(lit,1.));
    s.rough=.35;s.metal=0.;s.coat=.2;
    s.glow+=vec3(1.,.69,0.)*(.1+.55*u_night)*min(lit,1.)+vec3(1.,.93,.62)*pulse*(1.6+1.4*u_night)*lit;
  }
}`,
};

/** Light runs this far in one round, in radians of the earth: past the end of the longest route with its tail. */
const REACH = 2.19;
const ways = WAYS.map((w, k) => ({ ...w, tail: Math.min(0.232, w.angle / 2) / w.angle, phase: (k * 0.618034) % 1 }));
/** Where a light is along a route, 0 at its start; past 1 its tail is still coming in. */
export const head = (k: number, time: number) => ((((time * 0.16 + ways[k].phase) % 1) + 1) % 1) * (REACH / ways[k].angle);
/** A point of a route, t from 0 to 1. */
export function along(k: number, t: number): Vec3 {
  const line = ways[k].line, f = clamp(t) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(f)), u = f - i, a = line[i], b = line[i + 1];
  return [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
}

/** Where the camera is, as a direction from the middle of the earth. */
export const eye = (yaw: number, pitch: number): Vec3 => [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
/** Light from over the reader's left shoulder, wherever they stand. */
function key(view: View): Vec3 {
  const back = eye(view.yaw, view.pitch), right = normalize(cross([0, 1, 0], back)), up = cross(back, right);
  return normalize(add(add(scale(right, -0.42), scale(up, 0.5)), scale(back, 0.76)));
}
/** A frame upright on the ground at a place: x to the east, y up, z to the south. */
function upright(up: Vec3, lift: number, turn = 0): Mat4 {
  const east = normalize(cross([0, 1, 0], up)), south = cross(east, up), r = R + lift;
  const m = new Float32Array([...east, 0, ...up, 0, ...south, 0, up[0] * r, up[1] * r, up[2] * r, 1]);
  return turn ? multiply(m, pose(0, 0, 0, turn)) : m;
}

const still = pose(0, 0, 0);
export class Show {
  private glows = new Glows(64);
  private parts;
  private ways = new Float32Array(WAYS.length * 4);
  private feet = PLACES.map((p) => upright(p.up, 0));
  constructor(studio: Studio, model: Model, ground: TexImageSource) {
    this.parts = Object.fromEntries(Object.entries(model).map(([k, s]) => [k, studio.part(s)])) as Record<keyof Model, ReturnType<Studio['part']>>;
    studio.textures.set('u_shore', studio.picture(ground, { repeat: true }));
  }

  /** The head of a place's marker, for its label. */
  static top(i: number): Vec3 {
    return scale(PLACES[i].up, R + MAST + 0.05);
  }

  frame(s: State, time: number, night: number, view: View, fade: Fade, shadow: boolean): Shot {
    const P = this.parts, g = this.glows.clear();
    const items: Item[] = [{ part: P.ball, at: still, ink: 0, shade: false }, { part: P.routes, at: still }];
    PLACES.forEach((p, i) => {
      items.push({ part: P.post, at: this.feet[i], ink: 0.6 }, { part: P.head, at: upright(p.up, MAST, time * 0.7 + i), ink: 0.8 });
      g.add(scale(p.up, R + MAST), 0.15, [1, 0.84, 0.3], mix(0.25, 0.8, night));
    });
    ways.forEach((w, k) => {
      const mine = s.chosen === k, lit = s.chosen < 0 ? 1 : mix(1, mine ? 1.35 : 0.22, s.focus), at = mine ? head(k, s.since - w.phase / 0.16) : head(k, time);
      this.ways.set([at, w.tail, lit, 0], k * 4);
      if (at > 0 && at < 1) g.add(along(k, at), 0.12, [1, 0.94, 0.68], mix(0.45, 1, night) * Math.min(1, lit));
    });
    const k = mix(1, 0.24, night);
    return {
      view, fade, time, night, items, shadow, glows: g, shift: 0.5,
      sun: { dir: key(view), light: [0.98 * k, 0.94 * k, 0.86 * k], at: [0, 0, 0], reach: 6.4, deep: 24, soft: 2.6 },
      reach: 0.5, ao: 0.6, line: 0.8, edge: 0.9,
      uniforms: { u_ways: this.ways },
    };
  }
}
