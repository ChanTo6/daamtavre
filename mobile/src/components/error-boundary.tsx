import type { ErrorBoundaryProps } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing, darkPalette } from '../theme/theme';
import { Button } from './ui';
import { translateActive } from '../i18n/i18n-context';

/**
 * Rendered by expo-router when a screen throws. Deliberately does not use ThemeProvider:
 * the crash may well be *in* a provider, so this has to stand on its own. It uses the dark
 * palette directly, which is the app's default.
 *
 * The raw error message is shown only in development: in a release build it can expose
 * internals, and Sentry already receives the details.
 */
export function AppErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{translateActive('crash.title')}</Text>
      <Text style={styles.body}>{translateActive('crash.body')}</Text>

      {__DEV__ ? (
        <ScrollView style={styles.detailBox}>
          <Text style={styles.detail}>{error.message}</Text>
        </ScrollView>
      ) : null}

      <Button label={translateActive('common.tryAgain')} onPress={() => void retry()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: darkPalette.bg,
    padding: spacing.xl,
    justifyContent: 'center',
    gap: spacing.md,
  },
  title: {
    color: darkPalette.text,
    fontSize: fontSize.xl,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    color: darkPalette.textMuted,
    fontSize: fontSize.base,
    textAlign: 'center',
  },
  detailBox: {
    maxHeight: 160,
    backgroundColor: darkPalette.surface2,
    borderRadius: radius.md,
    padding: spacing.md,
    marginVertical: spacing.md,
  },
  detail: {
    color: darkPalette.danger,
    fontSize: fontSize.xs,
    fontFamily: 'monospace',
  },
});
