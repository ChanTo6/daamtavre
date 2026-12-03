import { router } from 'expo-router';
import { useCallback } from 'react';
import { profiles } from '../../api/endpoints';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { API_ORIGIN, PRIVACY_POLICY_URL } from '../../api/config';
import { useAuth } from '../../auth/auth-context';
import { ProfileBody } from '../../components/profile-body';
import { RequireAuth } from '../../components/require-auth';
import { Button, Card, Divider, ErrorState, Loading, Screen } from '../../components/ui';
import { useAsync } from '../../hooks/use-async';
import { useRefreshOnFocus } from '../../hooks/use-refresh-on-focus';
import { useNotifications } from '../../notifications/notifications-context';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useTheme, useThemedStyles } from '../../theme/theme-context';

async function openPrivacyPolicy(): Promise<void> {
  await Linking.openURL(PRIVACY_POLICY_URL);
}

export default function ProfileScreen() {
  return (
    <RequireAuth message="Sign in to see your profile, stats and collaboration requests.">
      <MyProfile />
    </RequireAuth>
  );
}

function MyProfile() {
  const styles = useThemedStyles(createStyles);
  const { theme, toggle } = useTheme();
  const { logout } = useAuth();
  const { pending, totalPending, refresh: refreshNotifications } = useNotifications();
  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => profiles.me(signal), []),
  );

  useRefreshOnFocus(
    useCallback(() => {
      reload(true);
      refreshNotifications();
    }, [reload, refreshNotifications]),
  );

  if (loading && !data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      {pending.length > 0 ? (
        <Card style={styles.pendingCard}>
          <Text style={styles.pendingTitle}>{totalPending} pending collaboration request(s)</Text>
          <Button
            label="Review requests"
            variant="secondary"
            onPress={() => router.push('/collaboration')}
          />
        </Card>
      ) : null}

      {data ? <ProfileBody profile={data} /> : null}

      <Divider />

      <Button
        label={theme === 'dark' ? '☀️  Switch to light mode' : '🌙  Switch to dark mode'}
        variant="secondary"
        onPress={toggle}
      />
      <View style={{ height: spacing.sm }} />
      <Button
        label="Edit profile"
        variant="secondary"
        onPress={() => router.push('/profile/edit')}
      />
      <View style={{ height: spacing.sm }} />
      <Button
        label="Blocked people"
        variant="secondary"
        onPress={() => router.push('/account/blocked')}
      />
      <View style={{ height: spacing.sm }} />
      <Button label="Sign out" variant="danger" onPress={() => void logout()} />

      <Divider />

      {/* Play requires the privacy policy to be reachable in-app, and account deletion to
          be reachable without contacting support. */}
      <Button label="Privacy policy" variant="ghost" onPress={() => void openPrivacyPolicy()} />
      <Button
        label="Delete my account"
        variant="ghost"
        onPress={() => router.push('/account/delete')}
      />

      {__DEV__ ? <Text style={styles.footer}>Connected to {API_ORIGIN}</Text> : null}
    </Screen>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    pendingCard: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    pendingTitle: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
      marginBottom: spacing.md,
    },
    footer: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
      textAlign: 'center',
      marginTop: spacing.xl,
    },
  });
