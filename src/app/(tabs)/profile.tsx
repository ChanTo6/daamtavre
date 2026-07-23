import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { collaboration, profiles } from '../../api/endpoints';
import type { PendingCollaborationSummaryDto } from '../../api/types';
import { ProfileBody } from '../../components/profile-body';
import { RequireAuth } from '../../components/require-auth';
import { Button, Card, Divider, ErrorState, Loading, Screen } from '../../components/ui';
import { useAsync } from '../../hooks/use-async';
import { useAuth } from '../../auth/auth-context';
import { colors, fontSize, spacing } from '../../theme/theme';
import { API_ORIGIN } from '../../api/config';

export default function ProfileScreen() {
  return (
    <RequireAuth message="Sign in to see your profile, stats and collaboration requests.">
      <MyProfile />
    </RequireAuth>
  );
}

function MyProfile() {
  const { logout } = useAuth();
  const [pending, setPending] = useState<PendingCollaborationSummaryDto[]>([]);
  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => profiles.me(signal), []),
  );

  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      reload(true);
      collaboration
        .pendingSummary(controller.signal)
        .then(setPending)
        .catch(() => {
          // Purely additive section - if it fails the profile itself is still useful.
        });
      return () => controller.abort();
    }, [reload]),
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
          <Text style={styles.pendingTitle}>
            {pending.reduce((total, item) => total + item.pendingCount, 0)} pending collaboration
            request(s)
          </Text>
          {pending.map((item) => (
            <Button
              key={item.projectId}
              label={`${item.projectTitle} · ${item.pendingCount}`}
              variant="secondary"
              style={styles.pendingButton}
              onPress={() => router.push(`/project/${item.projectId}/requests`)}
            />
          ))}
        </Card>
      ) : null}

      {data ? <ProfileBody profile={data} /> : null}

      <Divider />

      <Button label="Edit profile" variant="secondary" onPress={() => router.push('/profile/edit')} />
      <View style={{ height: spacing.sm }} />
      <Button label="Sign out" variant="danger" onPress={() => void logout()} />

      <Text style={styles.footer}>Connected to {API_ORIGIN}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  pendingButton: {
    marginBottom: spacing.xs,
  },
  footer: {
    color: colors.textFaint,
    fontSize: fontSize.xs,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
});
