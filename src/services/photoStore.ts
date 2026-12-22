import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';

const PHOTO_DIR = 'alarm_photos';

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf(',');
  return idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
}

/**
 * Saves a reference photo to Android/iOS app-private filesystem (keeping SharedPreferences light).
 * Returns a file path token ("fs://alarm_photos/...") on native, or the raw data URL on Web.
 */
export async function saveReferencePhoto(
  alarmId: string,
  dataUrl: string
): Promise<string> {
  if (!Capacitor.isNativePlatform() || !dataUrl.startsWith('data:')) {
    return dataUrl;
  }

  try {
    const safeId = alarmId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const path = `${PHOTO_DIR}/${safeId}.jpg`;
    await Filesystem.writeFile({
      path,
      data: stripDataUrlPrefix(dataUrl),
      directory: Directory.Data,
      recursive: true,
    });
    return `fs://${path}`;
  } catch (err) {
    console.warn('Filesystem write failed, keeping inline data URL:', err);
    return dataUrl;
  }
}

/**
 * Resolves either a "fs://..." saved file or an inline data URL into a displayable Data URL.
 */
export async function loadReferencePhoto(ref: string): Promise<string> {
  if (!ref) return '';
  if (!ref.startsWith('fs://')) return ref;

  try {
    const path = ref.replace(/^fs:\/\//, '');
    const result = await Filesystem.readFile({
      path,
      directory: Directory.Data,
    });
    const base64 = typeof result.data === 'string' ? result.data : '';
    return base64 ? `data:image/jpeg;base64,${base64}` : '';
  } catch (err) {
    console.warn('Filesystem read failed:', err);
    return '';
  }
}

export async function deleteReferencePhoto(ref?: string): Promise<void> {
  if (!ref || !ref.startsWith('fs://') || !Capacitor.isNativePlatform()) return;
  try {
    await Filesystem.deleteFile({
      path: ref.replace(/^fs:\/\//, ''),
      directory: Directory.Data,
    });
  } catch {
    // Ignore if already deleted
  }
}
