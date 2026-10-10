/**
 * Spark: photos go straight from the browser to Cloudinary with an UNSIGNED upload preset.
 * The preset is public, so lock it down in the Cloudinary console: allowed formats (jpg, png, heic, webp),
 * max file size 5 MB, a fixed folder prefix, no overwrite. Uploaded URLs are public but unguessable.
 */
import { cloudinary, ConfigError } from '../../lib/env';
import { validatePhoto } from '../common';
import type { UploadedPhoto, UploadPhotoInput } from '../types';

export async function uploadPhoto({ file, jobId }: UploadPhotoInput): Promise<UploadedPhoto> {
  validatePhoto(file);
  if (!cloudinary.cloudName || !cloudinary.uploadPreset)
    throw new ConfigError('Cloudinary', ['VITE_CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_UPLOAD_PRESET']);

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
