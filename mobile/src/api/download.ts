import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { ApiError } from './client';
import { readToken } from '../auth/token-storage';
import { translateActive } from '../i18n/i18n-context';

/**
 * Downloads a project asset with the caller's credentials attached.
 *
 * Handing the URL straight to the OS browser (or a plain <a href>) looks simpler but is
 * wrong: the browser has no bearer token, so anything on an unpublished project - which
 * includes every file the owner has just uploaded to their own draft - comes back as a 404.
 * The download endpoint is only [AllowAnonymous] in the sense that *published* projects are
 * publicly viewable.
 *
 * On native the file lands in the cache directory and is handed to the system share sheet,
 * which is how a user actually gets at it (there is no "Downloads" folder to open on iOS).
 * On web it becomes an object URL and a synthetic anchor click.
 */
/** The name comes from the server, so it must not be able to reach outside the downloads
 *  folder (`../`) or carry characters the file system rejects. */
function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[\u0000-\u001f<>:"|?*]/g, '_')
    .replace(/^\.+/, '')
    .trim();
  return cleaned || 'download';
}

export async function downloadAsset(url: string, serverFileName: string): Promise<void> {
  const fileName = safeFileName(serverFileName);
  const token = await readToken();
  const headers: Record<string, string> = { 'X-Client-Type': 'native' };
  if (token) headers.Authorization = `Bearer ${token}`;

  if (Platform.OS === 'web') {
    const response = await fetch(url, { headers });
    if (!response.ok) {
      throw new ApiError(
        response.status,
        response.status === 404
          ? translateActive('download.gone')
          : translateActive('download.failed'),
      );
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    // Revoking immediately can cancel the download in some browsers; one tick is enough.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    return;
  }

  // A name collision would otherwise make the second download of the same file fail.
  const destination = new Directory(Paths.cache, 'downloads');
  if (!destination.exists) destination.create({ intermediates: true });

  const existing = new File(destination, fileName);
  if (existing.exists) existing.delete();

  const file = await File.downloadFileAsync(url, new File(destination, fileName), { headers });

  if (!(await Sharing.isAvailableAsync())) {
    throw new ApiError(0, translateActive('download.cantOpen', { path: file.uri }));
  }

  await Sharing.shareAsync(file.uri);
}
