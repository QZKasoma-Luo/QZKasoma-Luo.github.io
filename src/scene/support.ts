// Can this browser draw a live model without keeping the processor busy?
//
// Each answer is found once in a visit, which goes on from page to page (src/lib/page.ts): every
// question costs a WebGL context, and Safari counts those it has not yet thrown away against sixteen.
let fast: boolean | undefined, any: boolean | undefined;

/** Without a graphics chip the browser draws WebGL on the processor. Such machines keep the still. */
export const accelerated = () => (fast ??= chip());
/** Is there any WebGL at all, however slow? */
export const able = () => (any ??= fast || webgl());

function chip() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    // Firefox names the chip straight away and warns about the extension. The others need it.
    let name = String(gl.getParameter(gl.RENDERER));
    const info = /webkit/i.test(name) && gl.getExtension('WEBGL_debug_renderer_info');
    if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

function webgl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

export const saver = () => Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Run once the page has loaded, the opening has finished and the main thread has a moment. */
export function settled(run: () => void) {
  const root = document.documentElement;
  const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 1500 }) : setTimeout(run, 300));
  const later = () => {
    if (!root.classList.contains('intro-active')) return void setTimeout(idle, 200);
    const watch = new MutationObserver(() => {
      if (root.classList.contains('intro-active')) return;
      watch.disconnect();
      setTimeout(idle, 260);
    });
    watch.observe(root, { attributes: true, attributeFilter: ['class'] });
  };
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}
