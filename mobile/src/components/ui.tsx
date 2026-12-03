import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useT } from '../i18n/i18n-context';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useTheme, useThemedStyles } from '../theme/theme-context';

/**
 * Every list and form screen is capped at this width. On a phone it is a no-op; on the web
 * build it stops a two-column form from stretching across a 27" monitor.
 */
export const CONTENT_MAX_WIDTH = 760;

export function Screen({
  children,
  scroll = false,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles);

  if (scroll) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.scrollContent, style]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.centered}>{children}</View>
      </ScrollView>
    );
  }
  return <View style={[styles.screen, style]}>{children}</View>;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useThemedStyles(createStyles);
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Heading({ children, level = 1 }: { children: ReactNode; level?: 1 | 2 | 3 }) {
  const styles = useThemedStyles(createStyles);
  const size = level === 1 ? fontSize.xl : level === 2 ? fontSize.lg : fontSize.md;
  return (
    <Text
      accessibilityRole="header"
      style={[
        styles.heading,
        { fontSize: size, marginBottom: level === 1 ? spacing.md : spacing.sm },
      ]}
    >
      {children}
    </Text>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const styles = useThemedStyles(createStyles);
  return <Text style={[styles.muted, style]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const variants = variantStyles(colors);
  const isDisabled = disabled || busy;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variants[variant].container,
        pressed && !isDisabled && styles.buttonPressed,
        isDisabled && styles.buttonDisabled,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variants[variant].label.color} size="small" />
      ) : (
        <Text style={[styles.buttonLabel, variants[variant].label]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  error,
  ...inputProps
}: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        // RN's default is a bright system-blue caret that clashes with the violet accent.
        selectionColor={colors.accentStrong}
        accessibilityLabel={label}
        {...inputProps}
        style={[
          styles.input,
          inputProps.multiline && styles.inputMultiline,
          error && styles.inputError,
        ]}
      />
      {hint && !error ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  tone = 'neutral',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'accent';
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const toneStyle = chipTones(colors)[tone];

  const content = (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: toneStyle.background,
          borderColor: selected ? toneStyle.text : 'transparent',
        },
      ]}
    >
      <Text style={[styles.chipLabel, { color: toneStyle.text }]}>{label}</Text>
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => (pressed ? styles.chipPressed : undefined)}
    >
      {content}
    </Pressable>
  );
}

export function Loading({ label }: { label?: string }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.stateBox}>
      <ActivityIndicator color={colors.accent} size="large" />
      {label ? <Text style={styles.stateText}>{label}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={styles.stateBox}>
      <Text style={[styles.stateText, { color: colors.danger }]}>{message}</Text>
      {onRetry ? (
        <Button label={t('common.tryAgain')} variant="secondary" onPress={onRetry} />
      ) : null}
    </View>
  );
}

export function EmptyState({ title, body }: { title: string; body?: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stateBox}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.stateText}>{body}</Text> : null}
    </View>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      style={styles.checkboxRow}
      hitSlop={4}
    >
      <View style={[styles.checkboxBox, checked && styles.checkboxBoxChecked]}>
        {checked ? <Text style={styles.checkboxTick}>✓</Text> : null}
      </View>
      <Text style={styles.checkboxLabel}>{label}</Text>
    </Pressable>
  );
}

export function Divider() {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.divider} />;
}

const variantStyles = (colors: Palette) =>
  ({
    primary: {
      container: { backgroundColor: colors.accent, borderColor: colors.accent },
      label: { color: colors.onAccent },
    },
    secondary: {
      container: { backgroundColor: colors.surface2, borderColor: colors.borderStrong },
      label: { color: colors.text },
    },
    danger: {
      container: { backgroundColor: colors.dangerSoft, borderColor: colors.danger },
      label: { color: colors.danger },
    },
    ghost: {
      container: { backgroundColor: 'transparent', borderColor: 'transparent' },
      label: { color: colors.accentStrong },
    },
  }) as const;

const chipTones = (colors: Palette) =>
  ({
    neutral: { background: colors.surface2, text: colors.textMuted },
    success: { background: colors.successSoft, text: colors.success },
    warning: { background: colors.warningSoft, text: colors.warning },
    danger: { background: colors.dangerSoft, text: colors.danger },
    accent: { background: colors.accentSoft, text: colors.accentStrong },
  }) as const;

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    scrollContent: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    centered: {
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: 'center',
    },
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.md,
    },
    heading: {
      color: colors.text,
      fontWeight: '700',
    },
    muted: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
    },
    button: {
      minHeight: 46,
      borderRadius: radius.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : null),
    },
    buttonPressed: {
      opacity: 0.82,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonLabel: {
      fontSize: fontSize.base,
      fontWeight: '700',
    },
    field: {
      marginBottom: spacing.lg,
    },
    fieldLabel: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      fontWeight: '600',
      marginBottom: spacing.xs,
    },
    input: {
      backgroundColor: colors.surface2,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      color: colors.text,
      fontSize: fontSize.base,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      minHeight: 46,
    },
    inputMultiline: {
      minHeight: 110,
      textAlignVertical: 'top',
    },
    inputError: {
      borderColor: colors.danger,
    },
    fieldHint: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
      marginTop: spacing.xs,
    },
    fieldError: {
      color: colors.danger,
      fontSize: fontSize.xs,
      marginTop: spacing.xs,
    },
    chip: {
      borderRadius: radius.pill,
      borderWidth: 1,
      paddingHorizontal: spacing.md,
      paddingVertical: 5,
    },
    chipPressed: {
      opacity: 0.75,
    },
    chipLabel: {
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
    stateBox: {
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.md,
    },
    stateText: {
      color: colors.textMuted,
      fontSize: fontSize.base,
      textAlign: 'center',
    },
    emptyTitle: {
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
      textAlign: 'center',
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: spacing.lg,
    },
    checkboxRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    checkboxBox: {
      width: 22,
      height: 22,
      borderRadius: radius.sm,
      borderWidth: 2,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    checkboxBoxChecked: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    checkboxTick: {
      color: colors.onAccent,
      fontSize: fontSize.sm,
      fontWeight: '800',
    },
    checkboxLabel: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.sm,
      lineHeight: 20,
    },
  });
