// Pictures drawn at run time, packed on one sheet: labels, signs, screens.
export interface Picture {
  w: number;
  h: number;
  draw(g: CanvasRenderingContext2D, w: number, h: number): void;
}
export interface Atlas {
  sheet: HTMLCanvasElement;
  /** Left, top, width and height of every picture, as shares of the sheet. */
  at: Float32Array;
}

/** Looks a picture up by its number. Place: 0–1, y up. */
export const picture = (room: number) => `
uniform sampler2D u_sheet;
uniform vec4 u_at[${room}];
vec4 picture(vec2 uv,int n){vec4 at=u_at[n];return texture(u_sheet,at.xy+vec2(uv.x,1.-uv.y)*at.zw);}`;

/** Shelves: pictures side by side, a new row when one is full. `room`: how many the shader has places for.
 *  `tight`: tall ones first, so that the rows fill up better. */
export async function pack(pictures: Picture[], room: number, wide = 1024, tight = false): Promise<Atlas> {
  const sheet = document.createElement('canvas'), gap = 8, at = new Float32Array(room * 4);
  sheet.width = wide;
  let x = gap, y = gap, row = 0;
  const spots: number[][] = [], order = pictures.map((_, i) => i);
  if (tight) order.sort((a, b) => pictures[b].h - pictures[a].h || pictures[b].w - pictures[a].w);
  for (const i of order) {
    const p = pictures[i];
    if (x + p.w + gap > wide) { x = gap; y += row + gap; row = 0; }
    spots[i] = [x, y];
    x += p.w + gap;
    row = Math.max(row, p.h);
  }
  sheet.height = 2 ** Math.ceil(Math.log2(y + row + gap));
  const g = sheet.getContext('2d')!;
  await Promise.race([document.fonts.load('900 60px Anybody', 'QZ'), new Promise((done) => setTimeout(done, 2500))]);
  pictures.forEach((p, i) => {
    g.save();
    g.translate(spots[i][0], spots[i][1]);
    g.beginPath();
    g.rect(0, 0, p.w, p.h);
    g.clip();
    p.draw(g, p.w, p.h);
    g.restore();
    at.set([spots[i][0] / wide, spots[i][1] / sheet.height, p.w / wide, p.h / sheet.height], i * 4);
  });
  return { sheet, at };
}
