#!/usr/bin/env node
/**
 * Rebuilds the artwork that is derived from the hero model:
 *
 *   public/scene/chart.svg          contour chart, traced from the same terrain
 *   public/scene/hero-{day,night}*  first frame of the hero, transparent
 *   public/scene/network*           the seabed view used by the research section
 *   public/scene/zhuhai-{day,night}*  the far shore, beside the job that was there
 *
 * Run it after changing anything in src/scene/. The outputs are committed, so
 * CI never needs a browser. Usage: npm run scene [-- --only=chart|stills]
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { createServer } from 'vite';

const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];
const OUT = new URL('../public/scene/', import.meta.url);
await mkdir(OUT, { recursive: true });

const server = await createServer({
  configFile: false,
  root: process.cwd(),
  logLevel: 'error',
  server: { port: 4390, strictPort: true, host: '127.0.0.1' },
  appType: 'mpa',
});
await server.listen();

try {
  if (!only || only === 'chart') await chart();
  if (!only || only === 'stills') await stills();
} finally {
  await server.close();
}

/** Marching squares over the terrain, joined into long simplified strokes. */
async function chart() {
  const { height } = await server.ssrLoadModule('/src/scene/terrain.ts');
  const { fbm } = await server.ssrLoadModule('/src/scene/math.ts');
  const x0 = -21, z0 = -13.5, step = 0.2, nx = 190, nz = 135, scale = 40;
  // A chart is drawn from averaged soundings: smooth the rock away, and add a
  // slow swell so the flat basin still carries a few depth curves.
  let grid = Array.from({ length: nz + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => {
    const x = x0 + i * step, z = z0 + j * step;
    return height(x, z) + (fbm(x * 0.15 + 5, z * 0.15 + 2, 3) - 0.5) * 4.4;
  }));
  for (let pass = 0; pass < 7; pass += 1) {
    grid = grid.map((row, j) => row.map((v, i) => {
      const g = (a, b) => grid[Math.min(nz, Math.max(0, a))][Math.min(nx, Math.max(0, b))];
      return (v * 4 + (g(j - 1, i) + g(j + 1, i) + g(j, i - 1) + g(j, i + 1)) * 2 + g(j - 1, i - 1) + g(j - 1, i + 1) + g(j + 1, i - 1) + g(j + 1, i + 1)) / 16;
    }));
  }
  const trace = (level) => {
    const segments = [];
    for (let j = 0; j < nz; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const v = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]].map((h) => h - level);
        const corner = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const cuts = [];
        for (let k = 0; k < 4; k += 1) {
          const a = v[k], b = v[(k + 1) % 4];
          if (a > 0 === b > 0) continue;
          const t = a / (a - b), p = corner[k], q = corner[(k + 1) % 4];
          cuts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
        }
        for (let k = 0; k + 1 < cuts.length; k += 2) segments.push([cuts[k], cuts[k + 1]]);
      }
    }
    return join(segments);
  };
  const key = (p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`;
  const join = (segments) => {
    const at = new Map();
    const push = (p, s) => at.set(key(p), [...(at.get(key(p)) ?? []), s]);
    segments.forEach((s) => { push(s[0], s); push(s[1], s); });
    const used = new Set(), lines = [];
    for (const first of segments) {
      if (used.has(first)) continue;
      used.add(first);
      const line = [...first];
      for (const end of [1, 0]) {
        for (;;) {
          const tip = end ? line.at(-1) : line[0];
          const next = (at.get(key(tip)) ?? []).find((s) => !used.has(s));
          if (!next) break;
          used.add(next);
          const p = key(next[0]) === key(tip) ? next[1] : next[0];
          if (end) line.push(p); else line.unshift(p);
        }
      }
      if (line.length > 16) lines.push(line);
    }
    return lines;
  };
  const simplify = (pts, e) => {
    if (pts.length < 3) return pts;
    const [a, b] = [pts[0], pts.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
    let far = 0, at = 0;
    for (let i = 1; i < pts.length - 1; i += 1) {
      const d = l < 1e-6 ? Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / l;
      if (d > far) { far = d; at = i; }
    }
    if (far < e) return [a, b];
    return [...simplify(pts.slice(0, at + 1), e).slice(0, -1), ...simplify(pts.slice(at), e)];
  };
  const u = step * scale;
  const path = (level) => trace(level).map((line) => {
    const p = simplify(line, 0.13).map(([x, y]) => [Math.round(x * u), Math.round(y * u)]);
    // Quadratics through the midpoints: every vertex becomes a soft bend.
    let d = `M${p[0][0]} ${p[0][1]}`, at = p[0];
    for (let i = 1; i < p.length; i += 1) {
      const end = i === p.length - 1 ? p[i] : [Math.round((p[i][0] + p[i + 1][0]) / 2), Math.round((p[i][1] + p[i + 1][1]) / 2)];
      d += `q${p[i][0] - at[0]} ${p[i][1] - at[1]} ${end[0] - at[0]} ${end[1] - at[1]}`;
      at = end;
    }
    return d.replace(/ -/g, '-');
  }).join('');
  const fine = [], bold = [];
  for (let k = -22; k <= 18; k += 1) (k % 5 === 0 ? bold : fine).push(path(k * 0.36 + 0.02));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${nx * u} ${nz * u}" fill="none" stroke="#000" stroke-linejoin="round"><path opacity=".55" stroke-width="1" d="${fine.join('')}"/><path stroke-width="1.8" d="${bold.join('')}"/></svg>\n`;
  await writeFile(new URL('chart.svg', OUT), svg);
  console.log(`chart.svg ${(svg.length / 1024).toFixed(1)} KB`);
}

async function stills() {
  const { chromium } = await import('playwright');
  const { default: sharp } = await import('sharp');
  const { BOX, BOX_WIDTH, SUN_AT, frame } = await server.ssrLoadModule('/src/scene/layout.ts');
  const { locate, projection } = await server.ssrLoadModule('/src/scene/renderer.ts');
  const { STATIONS, SUNRISE } = await server.ssrLoadModule('/src/scene/stage.ts');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  await page.goto('http://127.0.0.1:4390/scripts/scene/index.html');
  await page.waitForFunction(() => window.shoot, null, { timeout: 60000 });

  const height = 900, width = Math.round((height * BOX_WIDTH) / BOX.span);
  const home = frame('home', width, height, BOX.left / BOX_WIDTH);
  // Drawn at about the size it is shown, so its lines and dots keep their weight.
  const shore = { width: 640, height: 366, scale: 3.5, view: { ...STATIONS.zhuhai, cx: 0.552, cy: 0.4, span: 8.2 } };
  const shots = [
    ...[false, true].map((night) => ({
      name: `hero-${night ? 'night' : 'day'}`, widths: [1640, 1080], quality: night ? [50, 44] : [54, 45],
      shot: { width, height, scale: 2, time: 8.8, night, station: 'home', view: home.view, fade: home.fade },
    })),
    {
      name: 'network', widths: [1800, 1000], quality: [48, 44],
      shot: { width: 1200, height: 800, scale: 2, time: 8.35, night: true, station: 'seabed', view: { target: [-3.4, -3.35, 1.2], cx: 0.5, cy: 0.5, span: 7.6 }, fade: { x: [-1, -0.9, 2, 3], y: [-1, -0.5, 2, 3] } },
    },
    ...[false, true].map((night) => ({
      name: `zhuhai-${night ? 'night' : 'day'}`, widths: [1120, 640], quality: night ? [50, 44] : [54, 45], sky: sky(shore, night),
      shot: { ...shore, time: 8.8, night, station: 'zhuhai', fade: { x: [0, 0.11, 0.88, 1], y: [0, 0.2, 2, 3] } },
    })),
  ];
  /** The sun of the hero's sky artwork, or its moon, where it stands behind the larger shell. */
  function sky({ width, height, scale, view }, night) {
    const [x, y] = locate(projection(view, width / height).vp, SUNRISE).map((v, i) => v * (i ? height : width));
    const r = ((SUN_AT.r * STATIONS.zhuhai.span) / BOX.span) * (height / view.span), u = r / SUN_AT.r;
    const bars = Array.from({ length: 19 }, (_, i) => `<rect x="${x - r}" y="${y + (0.12 + i * 0.086) * u}" width="${2 * r}" height="${0.088 * (1 - (i / 18) * 0.92) * u}"/>`).join('');
    const bite = `<mask id="m"><rect width="100%" height="100%" fill="#fff"/><circle cx="${x + 0.72 * u}" cy="${y - 0.5 * u}" r="${r * 0.93}" fill="#000"/></mask>`;
    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}"><clipPath id="c"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>${bite}<g clip-path="url(#c)" fill="${night ? '#cfd9df' : '#ffef00'}"${night ? ' mask="url(#m)"' : ''}><rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${r + 0.1 * u}"/>${bars}</g></svg>`);
  }
  for (const { name, widths, quality, shot, sky: behind } of shots) {
    await page.setViewportSize({ width: shot.width, height: shot.height });
    const context = await browser.newContext({ viewport: { width: shot.width, height: shot.height }, deviceScaleFactor: shot.scale });
    const tab = await context.newPage();
    await tab.goto('http://127.0.0.1:4390/scripts/scene/index.html');
    await tab.waitForFunction(() => window.shoot, null, { timeout: 60000 });
    if (!(await tab.evaluate((s) => window.shoot(s), shot))) throw new Error(`${name} did not render`);
    let png = await tab.screenshot({ omitBackground: true });
    await context.close();
    if (behind) png = await sharp(png).composite([{ input: behind, blend: 'dest-over' }]).png().toBuffer();
    for (const [i, w] of widths.entries()) {
      const suffix = i ? '-s' : '';
      const image = sharp(png).resize({ width: w });
      const avif = await image.clone().avif({ quality: quality[i], effort: 6 }).toBuffer();
      const webp = await image.clone().webp({ quality: quality[i] + 22, alphaQuality: 80, effort: 6 }).toBuffer();
      await writeFile(new URL(`${name}${suffix}.avif`, OUT), avif);
      await writeFile(new URL(`${name}${suffix}.webp`, OUT), webp);
      console.log(`${name}${suffix} ${w}px  avif ${(avif.length / 1024).toFixed(0)} KB  webp ${(webp.length / 1024).toFixed(0)} KB`);
    }
  }
  await browser.close();
}
