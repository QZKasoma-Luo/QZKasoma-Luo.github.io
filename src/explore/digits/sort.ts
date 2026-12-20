// The two kernels of the project, in shaders: the distance from the drawing to every
// example, and a bitonic sort. One texel is one place; it holds the distance in its
// upper 20 bits and the number of the example in the lower 12, so comparing two whole
// numbers is enough. Every pass compares fixed pairs, all 2,048 of them at once.
import { clamp } from '../../scene/math';
import { HEAD } from '../kit/shaders';
import type { Studio } from '../kit/studio';
import { COUNT, PIXELS, ROW, place, room, sector } from './near';
import type { Examples } from './near';
import { SIDE } from './strokes';

/** All passes: phase m merges blocks of 2^m places, and its partners are 2^step places apart. */
export const PLAN: { phase: number; step: number }[] = [];
for (let phase = 1; phase <= 12; phase += 1) for (let step = phase - 1; step >= 0; step -= 1) PLAN.push({ phase, step });
export const PASSES = PLAN.length;

const FULL = `${HEAD}void main(){gl_Position=vec4(vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.,0.,1.);}`;
const MEASURE = `${HEAD}
uniform highp sampler2D u_book,u_input;
out uvec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  int sum=0;
  for(int y=0;y<${SIDE};y++)for(int x=0;x<${SIDE};x++){
    int d=int(texelFetch(u_book,c*${SIDE}+ivec2(x,y),0).r*255.+.5)-int(texelFetch(u_input,ivec2(x,y),0).r*255.+.5);
    sum+=d*d;
  }
  o=uvec4((uint(sum>>4)<<12)|uint(c.x+c.y*${ROW}),0u,0u,0u);
}`;
const SWAP = `${HEAD}
uniform highp usampler2D u_keys;
uniform int u_phase,u_step;
out uvec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  int i=c.x+c.y*${ROW},q=i^(1<<u_step);
  uint a=texelFetch(u_keys,c,0).r,b=texelFetch(u_keys,ivec2(q%${ROW},q/${ROW}),0).r;
  bool first=(i&(1<<u_step))==0,rising=((i>>u_phase)&1)==0;
  o=uvec4(first==rising?min(a,b):max(a,b),0u,0u,0u);
}`;
/** How high every example stands: near ones high. It follows the distances with a little delay. */
const RISE = `${HEAD}
uniform highp usampler2D u_keys,u_old;
uniform vec2 u_span;
uniform float u_level,u_ease;
out uvec4 o;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  float d=float(texelFetch(u_keys,c,0).r>>12),want=u_level*pow(clamp((u_span.y-d)/(u_span.y-u_span.x),0.,1.),1.7);
  o=uvec4(uint(mix(float(texelFetch(u_old,c,0).r)/65535.,want,u_ease)*65535.+.5),0u,0u,0u);
}`;

export class Sorter {
  /** Order after `n` passes and after one more. */
  before: WebGLTexture;
  after: WebGLTexture;
  heights: WebGLTexture;
  readonly book: WebGLTexture;
  readonly places: WebGLTexture;
  readonly input: WebGLTexture;
  n = -1;
  private start: WebGLTexture;
  private spare: WebGLTexture;
  private old: WebGLTexture;
  private target: WebGLFramebuffer;
  private programs;

  constructor(private studio: Studio, { pixels, labels }: Examples) {
    const { gl } = studio, wide = ROW * SIDE, keys = () => studio.texture(ROW, ROW, gl.R32UI, gl.NEAREST);
    [this.before, this.after, this.spare, this.start, this.heights, this.old] = Array.from({ length: 6 }, keys);
    this.target = gl.createFramebuffer()!;
    this.programs = { measure: studio.program(FULL, MEASURE), swap: studio.program(FULL, SWAP), rise: studio.program(FULL, RISE) };
    // All pictures side by side on one sheet, 64 × 64 of them
    const sheet = new Uint8Array(COUNT * PIXELS);
    for (let i = 0; i < COUNT; i += 1) for (let y = 0; y < SIDE; y += 1) sheet.set(pixels.subarray(i * PIXELS + y * SIDE, i * PIXELS + (y + 1) * SIDE), ((i / ROW | 0) * SIDE + y) * wide + (i % ROW) * SIDE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    this.book = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.book);
    gl.texStorage2D(gl.TEXTURE_2D, 3, gl.R8, wide, wide);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wide, wide, gl.RED, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.input = studio.texture(SIDE, SIDE, gl.R8, gl.LINEAR);
    // Where every place is: angle, distance from the centre, half its width, and the digit that starts there
    const seats = new Float32Array(COUNT * 4);
    for (let p = 0; p < COUNT; p += 1) seats.set([...place(p), room(p) * 0.46, labels[p] ?? sector(p)], p * 4);
    this.places = studio.texture(ROW, ROW, gl.RGBA32F, gl.NEAREST);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ROW, ROW, gl.RGBA, gl.FLOAT, seats);
  }

  private run(program: { p: WebGLProgram; u(name: string): WebGLUniformLocation | null }, to: WebGLTexture, inputs: [string, WebGLTexture][], more?: (u: (name: string) => WebGLUniformLocation | null) => void) {
    const { gl, empty } = this.studio;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
    gl.viewport(0, 0, ROW, ROW);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(program.p);
    inputs.forEach(([name, t], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(program.u(name), i);
    });
    more?.(program.u);
    gl.bindVertexArray(empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Compare a drawing with every example. */
  measure(picture: Uint8Array) {
    const { gl } = this.studio;
    gl.bindTexture(gl.TEXTURE_2D, this.input);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, SIDE, SIDE, gl.RED, gl.UNSIGNED_BYTE, picture);
    this.run(this.programs.measure, this.start, [['u_book', this.book], ['u_input', this.input]]);
    this.n = -1;
  }
  private swap(from: WebGLTexture, to: WebGLTexture, i: number) {
    const { gl } = this.studio, { phase, step } = PLAN[i];
    this.run(this.programs.swap, to, [['u_keys', from]], (u) => {
      gl.uniform1i(u('u_phase'), phase);
      gl.uniform1i(u('u_step'), step);
    });
  }
  /** Have the order after n passes at hand, and the one after the next. Going back starts from the beginning: that takes less than a millisecond. */
  at(n: number) {
    n = clamp(Math.floor(n), 0, PASSES - 1);
    if (n === this.n) return;
    if (this.n >= 0 && n === this.n + 1) [this.before, this.after, this.spare] = [this.after, this.spare, this.before];
    else {
      let from = this.start;
      for (let i = 0; i < n; i += 1) {
        this.swap(from, this.spare, i);
        from = this.spare;
        [this.before, this.spare] = [this.spare, this.before];
      }
      if (!n) this.copy();
    }
    this.swap(this.before, this.after, n);
    this.n = n;
  }
  /** Before the first pass the order is the one that was measured. */
  private copy() {
    const { gl } = this.studio;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.start, 0);
    gl.bindTexture(gl.TEXTURE_2D, this.before);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, ROW, ROW);
  }
  /** Let the heights follow. `span`: the distances of the highest and of the lowest. */
  rise(span: [number, number], level: number, ease: number) {
    const { gl } = this.studio;
    [this.heights, this.old] = [this.old, this.heights];
    this.run(this.programs.rise, this.heights, [['u_keys', this.start], ['u_old', this.old]], (u) => {
      gl.uniform2fv(u('u_span'), span);
      gl.uniform1f(u('u_level'), level);
      gl.uniform1f(u('u_ease'), ease);
    });
  }
  /** The order as plain numbers, for checks. */
  read(): Uint32Array {
    const { gl } = this.studio, all = new Uint32Array(COUNT * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.after, 0);
    gl.readPixels(0, 0, ROW, ROW, gl.RGBA_INTEGER, gl.UNSIGNED_INT, all);
    return all.filter((_, i) => i % 4 === 0);
  }
}
