import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useTheme } from '../theme/theme-context';

type ToastKind = 'success' | 'error' | 'info';

interface ToastState {
  show: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastState | null>(null);

const kindStyles = (
  colors: Palette,
): Record<ToastKind, { background: string; border: string; text: string }> => ({
  success: { background: colors.successSoft, border: colors.success, text: colors.success },
  error: { background: colors.dangerSoft, border: colors.danger, text: colors.danger },
  info: { background: colors.infoSoft, border: colors.info, text: colors.info },
});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: ToastKind } | null>(null);
  // useMemo rather than useRef().current: reading a ref during render is what the
  // react-hooks rules (correctly) flag, and this value only needs to survive re-renders.
  const opacity = useMemo(() => new Animated.Value(0), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const tones = kindStyles(colors);

  const show = useCallback(
    (message: string, kind: ToastKind = 'info') => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ message, kind });
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(
          ({ finished }) => {
            if (finished) setToast(null);
          },
        );
      }, 3200);
    },
    [opacity],
  );

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="box-none"
          style={[styles.wrapper, { opacity, bottom: insets.bottom + spacing.xxl * 2 }]}
        >
          <Pressable
            onPress={() => setToast(null)}
            accessibilityRole="alert"
            style={[
              styles.toast,
              {
                backgroundColor: tones[toast.kind].background,
                borderColor: tones[toast.kind].border,
              },
            ]}
          >
            <Text style={[styles.text, { color: tones[toast.kind].text }]}>{toast.message}</Text>
          </Pressable>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastState {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside a ToastProvider.');
  return context;
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
    // Keeps the toast above the tab bar on web, where there is no native z-ordering by
    // mount position within an absolutely-positioned overlay.
    ...(Platform.OS === 'web' ? { zIndex: 100 } : null),
  },
  toast: {
    maxWidth: 520,
    width: '100%',
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  text: {
    fontSize: fontSize.base,
    fontWeight: '600',
    textAlign: 'center',
  },
});
