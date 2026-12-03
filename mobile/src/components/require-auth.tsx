import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth/auth-context';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useT } from '../i18n/i18n-context';
import { useThemedStyles } from '../theme/theme-context';
import { Button, Loading, Screen } from './ui';

/**
 * Wraps screens that need a session. A redirect would be the obvious alternative, but on a
 * tab bar that's disorienting - the user taps "My projects" and lands somewhere else with
 * no explanation. Showing the reason in place, with the action next to it, is clearer.
 */
export function RequireAuth({ children, message }: { children: ReactNode; message: string }) {
  const styles = useThemedStyles(createStyles);
  const { user, restoring } = useAuth();
  const t = useT();

  if (restoring) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen>
        <View style={styles.box}>
          <Text style={styles.title}>{t('auth.requiredTitle')}</Text>
          <Text style={styles.body}>{message}</Text>
          <Link href="/login" asChild>
            <Button label={t('login.submit')} onPress={() => {}} />
          </Link>
          <Link href="/register" asChild>
            <Button label={t('auth.createAccount')} variant="ghost" onPress={() => {}} />
          </Link>
        </View>
      </Screen>
    );
  }

  return <>{children}</>;
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    box: {
      flex: 1,
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.md,
    },
    title: {
      color: colors.text,
      fontSize: fontSize.lg,
      fontWeight: '700',
      textAlign: 'center',
    },
    body: {
      color: colors.textMuted,
      fontSize: fontSize.base,
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
  });
