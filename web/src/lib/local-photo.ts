/** Emulator-only stand-in for Cloudinary (needs a canvas, so it lives in the web app): a ~20 KB JPEG data URL. */
import type { PhotoFile } from '@core/types';

export function shrinkToDataUrl(file: PhotoFile, max = 480, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file as Blob);
    const im = new Image();
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} couldn’t be read.`)); };
    im.onload = () => {
      const s = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    im.src = url;
  });
}
