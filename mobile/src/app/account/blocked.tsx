import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { moderation } from '../../api/endpoints';
import { formatDate } from '../../components/format';
import { RequireAuth } from '../../components/require-auth';
import { useToast } from '../../components/toast';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Heading,
  Loading,
  Muted,
  Screen,
} from '../../components/ui';
import { messageOf, useAsync } from '../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useThemedStyles } from '../../theme/theme-context';

export default function BlockedUsersScreen() {
  return (
    <RequireAuth message="Sign in to manage who you've blocked.">
      <BlockedUsers />
    </RequireAuth>
  );
}

function BlockedUsers() {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => moderation.blocks(signal), []),
  );

  const unblock = (userId: string) => {
    setBusyId(userId);
    moderation
      .unblock(userId)
      .then(() => {
        toast.show('Unblocked.', 'info');
        reload(true);
      })
      .catch((caught) => toast.show(messageOf(caught), 'error'))
      .finally(() => setBusyId(null));
  };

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
        <ErrorState message={error ?? 'Could not load your blocked list.'} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Heading>Blocked people</Heading>
      <Muted>You won&apos;t see comments from anyone on this list.</Muted>
      <View style={{ height: spacing.md }} />

      {data.length === 0 ? (
        <EmptyState title="Nobody blocked" body="You can block someone from their comment." />
      ) : (
        data.map((blocked) => (
          <Card key={blocked.userId}>
            <Text style={styles.name}>{blocked.displayName}</Text>
            <Muted>Blocked {formatDate(blocked.blockedAt)}</Muted>
            <View style={{ height: spacing.sm }} />
            <Button
              label="Unblock"
              variant="secondary"
              busy={busyId === blocked.userId}
              onPress={() => unblock(blocked.userId)}
            />
          </Card>
        ))
      )}
    </Screen>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    name: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
    },
  });
