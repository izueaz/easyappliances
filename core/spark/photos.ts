/**
 * Spark: photos go straight from the app to Cloudinary with an UNSIGNED upload preset.
 * The preset is public, so it is locked down in the Cloudinary console (allowed formats, JPG conversion,
 * 1600 px limit, no metadata, unguessable IDs). Uploaded URLs are public but unguessable.
 * `file` is a browser File on the web, or { uri, name, type, size, base64 } from the phone's camera/gallery picker.
 * The phone's fetch (expo/fetch since SDK 52+) rejects React Native's { uri } FormData parts ("Unsupported FormDataPart
 * implementation"), so a phone photo is sent as a base64 data URI, which Cloudinary accepts as `file`.
 */
import { validatePhoto } from '../common';
import { ConfigError } from '../errors';
import { getConfig, getPlatform } from '../runtime';
import type { UploadedPhoto, UploadPhotoInput } from '../types';

export const cloudinaryConfigured = () => {
  const { cloudName, uploadPreset } = getConfig().cloudinary;
  return Boolean(cloudName && uploadPreset);
};

export async function uploadPhoto({ file, jobId }: UploadPhotoInput): Promise<UploadedPhoto> {
  validatePhoto(file);
  const { useEmulator, cloudinary } = getConfig();
  if (!cloudinaryConfigured()) {
    const local = getPlatform().localPhotoCopy;
    if (useEmulator && local) { console.info('[uploadPhoto] Cloudinary not configured — storing a local demo copy'); return { url: await local(file) }; }
    throw new ConfigError('Cloudinary', ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_UPLOAD_PRESET']);
  }

  const body = new FormData();
  if ('uri' in file) {
    if (!file.base64) throw new Error(`${file.name} could not be read. Please pick the photo again.`);
    body.append('file', `data:${file.type};base64,${file.base64}`);
  } else body.append('file', file);
  body.append('upload_preset', cloudinary.uploadPreset);
  body.append('folder', `easy-appliances/jobs/${jobId}`);
  body.append('tags', `job_${jobId}`);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`, { method: 'POST', body });
  const data = (await res.json().catch(() => ({}))) as { secure_url?: string; error?: { message?: string } };
  if (!res.ok || !data.secure_url) throw new Error(`Photo upload failed: ${data.error?.message ?? res.statusText}`);
  return { url: data.secure_url };
}
