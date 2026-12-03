import { activeLocale, translateActive } from '../i18n/i18n-context';

/** Matches the web app's `shared/utils/format.ts` so both clients round the same way. */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Uses the app's chosen language rather than the phone's, so a Georgian screen doesn't show
 * an English month. Callers are components that already re-render on a language switch.
 */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return date.toLocaleDateString(activeLocale(), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** "3 days ago" for feed-ish contexts, falling back to an absolute date past a month. */
export function formatRelative(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return translateActive('time.justNow');
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return translateActive('time.minutesAgo', { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return translateActive('time.hoursAgo', { count: hours });
  const days = Math.round(hours / 24);
  if (days < 30) return translateActive('time.daysAgo', { count: days });
  return formatDate(iso);
}

/** Extension including the dot, lowercased - '' when the name has none. */
export function extensionOf(fileName: string): string {
  const index = fileName.lastIndexOf('.');
  return index === -1 ? '' : fileName.slice(index).toLowerCase();
}
