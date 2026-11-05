/**
 * Phone photos: pick from the camera or gallery, shrink before upload (big camera files → ≤ 1600 px JPEG, well under
 * the 5 MB limit), and — emulator only — make a small data-URL copy in place of Cloudinary (like web/src/lib/local-photo.ts).
 */
import type { NativePhoto, PhotoFile } from '@core/types';
import { MIN_PHOTO_BYTES, MIN_PHOTO_EDGE } from '@shared/constants';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

async function shrink(uri: string, max: number, compress: number, base64 = false) {
  const ctx = ImageManipulator.manipulate(uri);
  const original = await ctx.renderAsync();
  if (Math.max(original.width, original.height) > max)
    ctx.resize(original.width >= original.height ? { width: max } : { height: max });
  const image = await ctx.renderAsync();
  return image.saveAsync({ compress, format: SaveFormat.JPEG, base64 });
}

/** Ready-to-upload copy of a picked photo: { uri, name, type, size, base64 } — the shape core's uploadPhoto() expects. */
async function prepare(asset: ImagePicker.ImagePickerAsset, n: number): Promise<NativePhoto> {
  const out = await shrink(asset.uri, 1600, 0.8, true);
  // Exact byte size from the base64 copy (avoids a file-system dependency): 4 base64 chars = 3 bytes, minus padding.
  const b64 = out.base64 ?? '';
  const size = Math.floor(b64.length * 3 / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
  return { uri: out.uri, name: `photo-${Date.now()}-${n}.jpg`, type: 'image/jpeg', size, base64: b64 };
}

/** Opens the camera or the gallery for one photo. Returns null if cancelled; throws a readable error otherwise. */
export async function pickPhoto(source: 'camera' | 'gallery'): Promise<NativePhoto | null> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error(source === 'camera'
    ? 'Camera access is off. Allow it for Easy Appliances in your phone’s Settings to take photos.'
    : 'Photo access is off. Allow it for Easy Appliances in your phone’s Settings to add photos.');
  const res = source === 'camera'
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false, quality: 1 });
  if (res.canceled || !res.assets.length) return null;
  const asset = res.assets[0];
  if (Math.min(asset.width, asset.height) < MIN_PHOTO_EDGE) {
    throw new Error(`That image is too small to be useful. Choose a photo at least ${MIN_PHOTO_EDGE} px on its shortest side.`);
  }
  const photo = await prepare(asset, 1);
  if (photo.size < MIN_PHOTO_BYTES) {
    throw new Error('That image is too small to be useful. Choose a clear photo of the appliance or model label.');
  }
  return photo;
}

/** Emulator-only stand-in for Cloudinary: a ~20 KB JPEG data URL stored on the job (never used in production). */
export async function shrinkToDataUrl(file: PhotoFile): Promise<string> {
  const out = await shrink((file as NativePhoto).uri, 480, 0.6, true);
  return `data:image/jpeg;base64,${out.base64}`;
}
