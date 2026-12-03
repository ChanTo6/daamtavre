import { router } from 'expo-router';
import { useCallback } from 'react';
import { profiles } from '../../api/endpoints';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { API_ORIGIN, PRIVACY_POLICY_URL } from '../../api/config';
import { useAuth } from '../../auth/auth-context';
import { EmailConfirmationBanner } from '../../components/email-confirmation-banner';
import { LanguagePicker } from '../../components/language-picker';
import { ProfileBody } from '../../components/profile-body';
import { RequireAuth } from '../../components/require-auth';
import { Button, Card, Divider, ErrorState, Heading, Loading, Screen } from '../../components/ui';
import { useAsync } from '../../hooks/use-async';
import { useRefreshOnFocus } from '../../hooks/use-refresh-on-focus';
import { useT } from '../../i18n/i18n-context';
import { useNotifications } from '../../notifications/notifications-context';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useTheme, useThemedStyles } from '../../theme/theme-context';

async function openPrivacyPolicy(): Promise<void> {
  await Linking.openURL(PRIVACY_POLICY_URL);
}

export default function ProfileScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('profile.signInRequired')}>
      <MyProfile />
    </RequireAuth>
  );
}

function Gap() {
  return <View style={{ height: spacing.sm }} />;
}

function MyProfile() {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const { theme, toggle } = useTheme();
  const { user, logout, refreshUser } = useAuth();
  const { pending, totalPending, refresh: refreshNotifications } = useNotifications();
  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => profiles.me(signal), []),
  );

  useRefreshOnFocus(
    useCallback(() => {
      reload(true);
      refreshNotifications();
      // Picks up a confirmation done in the browser or a 2FA change on another device.
      void refreshUser();
    }, [reload, refreshNotifications, refreshUser]),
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
      <EmailConfirmationBanner />

      {pending.length > 0 ? (
        <Card style={styles.pendingCard}>
          <Text style={styles.pendingTitle}>
            {t('profile.pendingRequests', { count: totalPending })}
          </Text>
          <Button
            label={t('profile.reviewRequests')}
            variant="secondary"
            onPress={() => router.push('/collaboration')}
          />
        </Card>
      ) : null}

      {data ? <ProfileBody profile={data} /> : null}

      <Divider />

      <Button
        label={t('profile.editProfile')}
        variant="secondary"
        onPress={() => router.push('/profile/edit')}
      />
      <Gap />
      <Button
        label={t('profile.security')}
        variant="secondary"
        onPress={() => router.push('/account/security')}
      />
      <Gap />
      {user?.isModerator ? (
        <>
          <Button
            label={t('profile.moderation')}
            variant="secondary"
            onPress={() => router.push('/moderation')}
          />
          <Gap />
        </>
      ) : null}
      <Button
        label={t('profile.blocked')}
        variant="secondary"
        onPress={() => router.push('/account/blocked')}
      />
      <Gap />
      <Button
        label={theme === 'dark' ? `☀️  ${t('profile.lightMode')}` : `🌙  ${t('profile.darkMode')}`}
        variant="secondary"
        onPress={toggle}
      />

      <Divider />

      <Heading level={3}>{t('language.title')}</Heading>
      <LanguagePicker />

      <Divider />

      <Button label={t('profile.signOut')} variant="danger" onPress={() => void logout()} />

      <Divider />

      {/* Play requires the privacy policy to be reachable in-app, and account deletion to
          be reachable without contacting support. */}
      <Button
        label={t('profile.privacy')}
        variant="ghost"
        onPress={() => void openPrivacyPolicy()}
      />
      <Button
        label={t('profile.deleteAccount')}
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
