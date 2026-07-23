import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { profiles } from '../../api/endpoints';
import { ProfileBody } from '../../components/profile-body';
import { ErrorState, Loading, Screen } from '../../components/ui';
import { useAsync } from '../../hooks/use-async';

export default function PublicProfileScreen() {
  const params = useLocalSearchParams<{ userId: string }>();
  const userId = params.userId;

  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => profiles.byId(userId, signal), [userId]),
  );

  if (loading && !data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <ErrorState message={error ?? 'Profile not found.'} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: data.displayName }} />
      <ProfileBody profile={data} />
    </Screen>
  );
}
