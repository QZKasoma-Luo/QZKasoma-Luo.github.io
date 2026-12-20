// Runs in the browser that render-scene.mjs opens. Draws one frame and waits for it.
import { build } from '../../src/scene/build';
import { createRenderer } from '../../src/scene/renderer';
import type { Fade, View } from '../../src/scene/renderer';
import { Stage, STATIONS } from '../../src/scene/stage';
import type { Station } from '../../src/scene/stage';

export interface Shot {
  width: number;
  height: number;
  scale: number;
  time: number;
  night: boolean;
  station: Station;
  view: Partial<View> & { cx: number; cy: number };
  fade: Fade;
}

const canvas = document.querySelector('canvas')!;
const renderer = createRenderer(canvas, build(), true);
const stage = new Stage();

async function shoot(shot: Shot) {
  canvas.style.width = `${shot.width}px`;
  canvas.style.height = `${shot.height}px`;
  renderer.resize(shot.width, shot.height, shot.scale);
  const view = { ...STATIONS[shot.station], ...shot.view } as View;
  for (let i = 0; i < 200; i += 1) {
    if (renderer.render(stage.frame(shot.time, view, shot.fade, shot.night ? 1 : 0, true))) return true;
    await new Promise((done) => setTimeout(done, 30));
  }
  return false;
}

declare global {
  interface Window {
    shoot: typeof shoot;
  }
}
window.shoot = shoot;
