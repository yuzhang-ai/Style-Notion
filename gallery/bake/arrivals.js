import { stations, cameraFormat } from '../collection.js';

const frameReady = async (check, timeout = 30000) => {
  const start = performance.now();
  while (!check()) {
    if (performance.now() - start > timeout) throw new Error('未能等到完整的 3D 画面');
    await new Promise(requestAnimationFrame);
  }
};

// These cameras cover the tallest viewport in each lens range. The live
// gallery uses the same horizontal field of view and crops vertically.
const formats = [[935,1100,960], [400,920,520], [425,500,680]];
export const total = formats.length * 2 * stations.length;

export async function renderArrivals(frame, write, onlyFormat) {
  const output = document.createElement('canvas');
  const ctx = output.getContext('2d', {alpha:false});
  const previous = localStorage.getItem('galleryLight');
  const view = frame.contentWindow;
  const inspect = () => view.__GALLERY_INSPECT__?.();
  try {
    for (const [w,h,width] of formats) {
      const format = cameraFormat(w,h);
      if (onlyFormat && format !== onlyFormat) continue;
      frame.width = w;
      frame.height = h;
      if (!frame.hasAttribute('src')) frame.src = new URL('../../', import.meta.url);
      await frameReady(() => inspect()?.allTexturesReady && !view.document.querySelector('.gallery-still')
        && inspect().viewport.w === w && inspect().viewport.h === h);
      const canvas = view.document.querySelector('.tunnel-canvas');
      const light = view.document.getElementById('lightMode');
      output.width = width;
      output.height = Math.round(h * width / w);
      ctx.imageSmoothingQuality = 'high';
      for (const mode of ['night','day']) {
        const day = mode === 'day';
        if ((light.getAttribute('aria-pressed') === 'true') !== day) light.click();
        await frameReady(() => inspect().daylight === Number(day));
        for (const {index,code} of stations) {
          await new Promise(requestAnimationFrame);
          // Copy the WebGL back buffer synchronously before the compositor clears it.
          inspect().goToStopImmediate(index);
          ctx.drawImage(canvas,0,0,output.width,output.height);
          const data = await new Promise(resolve => output.toBlob(resolve,'image/webp',.79));
          if (data?.type !== 'image/webp' || data.size < 2800) throw new Error('首帧异常 ' + code);
          await write([format,mode,code].join('-') + '.webp',data);
        }
      }
    }
  } finally {
    frame.remove();
    if (previous === null) localStorage.removeItem('galleryLight');
    else localStorage.setItem('galleryLight',previous);
  }
}
