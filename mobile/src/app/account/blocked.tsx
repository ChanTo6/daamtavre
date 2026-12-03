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
import { useT } from '../../i18n/i18n-context';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useThemedStyles } from '../../theme/theme-context';

export default function BlockedUsersScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('blocked.signInRequired')}>
      <BlockedUsers />
    </RequireAuth>
  );
}

function BlockedUsers() {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const t = useT();
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => moderation.blocks(signal), []),
  );

  const unblock = (userId: string) => {
    setBusyId(userId);
    moderation
      .unblock(userId)
      .then(() => {
        toast.show(t('blocked.unblocked'), 'info');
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
        <ErrorState message={error ?? t('errors.generic')} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Heading>{t('screens.blocked')}</Heading>
      <Muted>{t('blocked.body')}</Muted>
      <View style={{ height: spacing.md }} />

      {data.length === 0 ? (
        <EmptyState title={t('blocked.emptyTitle')} body={t('blocked.emptyBody')} />
      ) : (
        data.map((blocked) => (
          <Card key={blocked.userId}>
            <Text style={styles.name}>{blocked.displayName}</Text>
            <Muted>{t('blocked.since', { date: formatDate(blocked.blockedAt) })}</Muted>
            <View style={{ height: spacing.sm }} />
            <Button
              label={t('blocked.unblock')}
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
