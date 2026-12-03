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
import { en, type TranslationKey } from './en';
import { ka } from './ka';
import { ru } from './ru';

export type Language = 'ka' | 'en' | 'ru';
export type { TranslationKey };

/** Shown in their own language, so someone who can't read the current one still finds theirs. */
export const LANGUAGES: { code: Language; nativeName: string }[] = [
  { code: 'ka', nativeName: 'ქართული' },
  { code: 'en', nativeName: 'English' },
  { code: 'ru', nativeName: 'Русский' },
];

const DICTIONARIES: Record<Language, Record<TranslationKey, string>> = { en, ka, ru };

/** BCP 47 tags for date formatting. */
const LOCALES: Record<Language, string> = { ka: 'ka-GE', en: 'en-GB', ru: 'ru-RU' };

const LANGUAGE_KEY = 'daasrule_language';

export type TranslationParams = Record<string, string | number>;
export type TFunction = (key: TranslationKey, params?: TranslationParams) => string;

function isLanguage(value: unknown): value is Language {
  return value === 'ka' || value === 'en' || value === 'ru';
}

/**
 * The app is made for Georgia, so Georgian is the default. A phone set to Russian gets
 * Russian; everyone can switch in Profile or on the sign-in screen.
 */
function deviceLanguage(): Language {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase();
    if (locale.startsWith('ru')) return 'ru';
  } catch {
    // Intl missing or broken - the default stands.
  }
  return 'ka';
}

function readStoredSync(): Language | null {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') return null;
  const stored = localStorage.getItem(LANGUAGE_KEY);
  return isLanguage(stored) ? stored : null;
}

/**
 * Code outside React (the API client's fallback messages) can't use the hook, so the
 * provider keeps this in step with the chosen language.
 */
let activeLanguage: Language = readStoredSync() ?? deviceLanguage();

export function translate(
  language: Language,
  key: TranslationKey,
  params?: TranslationParams,
): string {
  const template = DICTIONARIES[language][key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Locale of the chosen language, for formatting helpers called from render code. */
export function activeLocale(): string {
  return LOCALES[activeLanguage];
}

/** For non-React code only; components use `useI18n().t` so they re-render on a switch. */
export function translateActive(key: TranslationKey, params?: TranslationParams): string {
  return translate(activeLanguage, key, params);
}

interface I18nState {
  language: Language;
  /** BCP 47 locale for Intl/date formatting. */
  locale: string;
  setLanguage: (language: Language) => void;
  t: TFunction;
}

const I18nContext = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(activeLanguage);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    SecureStore.getItemAsync(LANGUAGE_KEY)
      .then((stored) => {
        if (cancelled || !isLanguage(stored)) return;
        activeLanguage = stored;
        setLanguageState(stored);
      })
      .catch(() => {
        // Unreadable preference: keep the default.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback((next: Language) => {
    activeLanguage = next;
    setLanguageState(next);
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(LANGUAGE_KEY, next);
      if (typeof document !== 'undefined') document.documentElement.lang = next;
    } else {
      void SecureStore.setItemAsync(LANGUAGE_KEY, next);
    }
  }, []);

  const value = useMemo<I18nState>(
    () => ({
      language,
      locale: LOCALES[language],
      setLanguage,
      t: (key, params) => translate(language, key, params),
    }),
    [language, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nState {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside an I18nProvider.');
  return context;
}

/** Shorthand for the common case of only needing `t`. */
export function useT(): TFunction {
  return useI18n().t;
}
