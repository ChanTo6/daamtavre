/**
 * Mirrors the design tokens in the web app's `src/styles.css` so the two clients read as
 * one product. The web app's fluid clamp() type scale has no RN equivalent, so those
 * collapse to fixed sizes here - phones don't span the viewport range that scale exists for.
 */
export const colors = {
  bg: '#0d0e12',
  surface: '#15171d',
  surface2: '#1b1e26',
  surfaceHover: '#232732',
  border: '#292d37',
  borderStrong: '#3a3f4c',

  text: '#f1f2f5',
  textMuted: '#9aa0ad',
  textFaint: '#6b7280',

  accent: '#8b5cf6',
  accentStrong: '#a78bfa',
  accentSoft: 'rgba(139, 92, 246, 0.16)',
  accent2: '#2dd4bf',
  accent2Soft: 'rgba(45, 212, 191, 0.16)',

  success: '#34d399',
  successSoft: 'rgba(52, 211, 153, 0.16)',
  warning: '#fbbf24',
  warningSoft: 'rgba(251, 191, 36, 0.16)',
  danger: '#f87171',
  dangerSoft: 'rgba(248, 113, 113, 0.16)',
  info: '#60a5fa',
  infoSoft: 'rgba(96, 165, 250, 0.16)',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

export const fontSize = {
  xs: 12,
  sm: 13,
  base: 15,
  md: 17,
  lg: 20,
  xl: 24,
  xxl: 30,
} as const;
