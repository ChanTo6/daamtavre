import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { darkPalette, lightPalette, type Palette } from './theme';

export type ThemeName = 'dark' | 'light';

/** Same storage key the web app uses, for symmetry - the two never share a store. */
const THEME_KEY = 'daamtavre_theme';

interface ThemeState {
  theme: ThemeName;
  colors: Palette;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeState | null>(null);

function readStored(): ThemeName | null {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return null;
  const stored = localStorage.getItem(THEME_KEY);
  return stored === 'light' || stored === 'dark' ? stored : null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Web can read its store synchronously, so the first paint is already correct. Native has
  // to await SecureStore, and defaults to dark (the web app's default) until it resolves.
  const [theme, setTheme] = useState<ThemeName>(() => readStored() ?? 'dark');

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    SecureStore.getItemAsync(THEME_KEY)
      .then((stored) => {
        if (cancelled || (stored !== 'light' && stored !== 'dark')) return;
        setTheme(stored);
      })
      .catch(() => {
        // A missing or unreadable preference just means the default stands.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: ThemeName = current === 'dark' ? 'light' : 'dark';
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') localStorage.setItem(THEME_KEY, next);
      } else {
        void SecureStore.setItemAsync(THEME_KEY, next);
      }
      return next;
    });
  }, []);

  const value = useMemo<ThemeState>(
    () => ({ theme, colors: theme === 'dark' ? darkPalette : lightPalette, toggle }),
    [theme, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside a ThemeProvider.');
  return context;
}

/**
 * Builds a StyleSheet from the active palette. `factory` must be defined at module scope so
 * it is referentially stable - an inline arrow would rebuild the sheet on every render.
 */
export function useThemedStyles<T>(factory: (colors: Palette) => T): T {
  const { colors } = useTheme();
  return useMemo(() => factory(colors), [factory, colors]);
}
