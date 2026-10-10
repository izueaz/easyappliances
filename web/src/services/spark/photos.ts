/**
 * Spark: photos go straight from the browser to Cloudinary with an UNSIGNED upload preset.
 * The preset is public, so lock it down in the Cloudinary console: allowed formats (jpg, png, heic, webp),
 * max file size 5 MB, a fixed folder prefix, no overwrite. Uploaded URLs are public but unguessable.
 */
import { cloudinary, ConfigError, USE_EMULATOR } from '../../lib/env';
import { validatePhoto } from '../common';
import type { UploadedPhoto, UploadPhotoInput } from '../types';

/** Emulator-only stand-in for Cloudinary: a small JPEG data URL (≈ 20 KB) stored on the job. Never used in production. */
function shrinkToDataUrl(file: File, max = 480, quality = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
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

export const cloudinaryConfigured = () => Boolean(cloudinary.cloudName && cloudinary.uploadPreset);

export async function uploadPhoto({ file, jobId }: UploadPhotoInput): Promise<UploadedPhoto> {
  validatePhoto(file);
  if (!cloudinaryConfigured()) {
    if (USE_EMULATOR) { console.info('[uploadPhoto] Cloudinary not configured — storing a local demo copy'); return { url: await shrinkToDataUrl(file) }; }
    throw new ConfigError('Cloudinary', ['VITE_CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_UPLOAD_PRESET']);
  }

  const body = new FormData();
  body.append('file', file);
  body.append('upload_preset', cloudinary.uploadPreset);
  body.append('folder', `easy-appliances/jobs/${jobId}`);
  body.append('tags', `job_${jobId}`);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`, { method: 'POST', body });
  const data = (await res.json().catch(() => ({}))) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) throw new Error(`Photo upload failed: ${data.error?.message ?? res.statusText}`);
  return { url: data.secure_url };
}
