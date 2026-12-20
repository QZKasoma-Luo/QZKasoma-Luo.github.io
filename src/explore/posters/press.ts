// Prints a poster flat, ink by ink, the way the shader does it: for the PNG that can be
// saved, for the pictures on the page and for browsers without WebGL.
import { clamp } from '../../scene/math';
import { H, Plates, W } from './plates';
import type { Poster } from './plates';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function press(poster: Poster, value: number, time: number, width: number, canvas = document.createElement('canvas')) {
  const height = Math.round((width * H) / W), g = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const plates = new Plates(g);
  plates.begin(width);
  poster.draw(plates, clamp(value), time);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over';
  const sheet = g.getImageData(0, 0, width, height), { data } = sheet, paper = rgb(poster.paper), inks = poster.inks.map((k) => ({ c: rgb(k.color), cover: k.cover }));
  for (let i = 0; i < data.length; i += 4) {
    let r = paper[0], b = paper[1], c = paper[2];
    for (let n = 0; n < inks.length; n += 1) {
      const a = data[i + n] / 255;
      if (!a) continue;
      const { c: k, cover } = inks[n];
      r += (((r * k[0]) / 255) * (1 - cover) + k[0] * cover - r) * a;
      b += (((b * k[1]) / 255) * (1 - cover) + k[1] * cover - b) * a;
      c += (((c * k[2]) / 255) * (1 - cover) + k[2] * cover - c) * a;
    }
    data[i] = r;
    data[i + 1] = b;
    data[i + 2] = c;
  }
  g.putImageData(sheet, 0, 0);
  return canvas;
}
