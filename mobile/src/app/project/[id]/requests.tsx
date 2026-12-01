import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { collaboration as collaborationApi } from '../../../api/endpoints';
import { CollaborationStatus, type CollaborationRequestDto } from '../../../api/types';
import { formatRelative } from '../../../components/format';
import { RequireAuth } from '../../../components/require-auth';
import { useToast } from '../../../components/toast';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Heading,
  Loading,
  Muted,
  Screen,
} from '../../../components/ui';
import { messageOf, useAsync } from '../../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../../theme/theme';
import { useThemedStyles } from '../../../theme/theme-context';

export default function RequestsScreen() {
  return (
    <RequireAuth message="Sign in to review collaboration requests.">
      <Requests />
    </RequireAuth>
  );
}

const STATUS_TONE = {
  [CollaborationStatus.Pending]: 'warning',
  [CollaborationStatus.Accepted]: 'success',
  [CollaborationStatus.Rejected]: 'danger',
  [CollaborationStatus.Withdrawn]: 'neutral',
} as const;

const STATUS_LABEL = {
  [CollaborationStatus.Pending]: 'Pending',
  [CollaborationStatus.Accepted]: 'Accepted',
  [CollaborationStatus.Rejected]: 'Rejected',
  [CollaborationStatus.Withdrawn]: 'Withdrawn',
} as const;

function Requests() {
  const params = useLocalSearchParams<{ id: string }>();
  const projectId = Number(params.id);
  const { data, loading, error, reload } = useAsync(
    useCallback(
      (signal: AbortSignal) => collaborationApi.forProject(projectId, signal),
      [projectId],
    ),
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

  const requests = data ?? [];
  const pending = requests.filter((request) => request.status === CollaborationStatus.Pending);
  const handled = requests.filter((request) => request.status !== CollaborationStatus.Pending);

  return (
    <Screen scroll>
      <Heading>Pending</Heading>
      {pending.length === 0 ? (
        <EmptyState title="Nothing waiting" body="New requests will show up here." />
      ) : (
        pending.map((request) => (
          <RequestCard key={request.id} request={request} onChanged={() => reload(true)} />
        ))
      )}

      {handled.length > 0 ? (
        <>
          <View style={{ height: spacing.lg }} />
          <Heading level={2}>Already handled</Heading>
          {handled.map((request) => (
            <RequestCard key={request.id} request={request} onChanged={() => reload(true)} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

function RequestCard({
  request,
  onChanged,
}: {
  request: CollaborationRequestDto;
  onChanged: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const respond = (action: 'accept' | 'reject') => {
    setBusy(true);
    const call = action === 'accept' ? collaborationApi.accept : collaborationApi.reject;
    call(request.id)
      .then(() => {
        toast.show(action === 'accept' ? 'Collaborator added.' : 'Request rejected.', 'info');
        onChanged();
      })
      .catch((caught) => toast.show(messageOf(caught), 'error'))
      .finally(() => setBusy(false));
  };

  return (
    <Card>
      <View style={styles.header}>
        <Text style={styles.name}>{request.requesterDisplayName}</Text>
        <Chip label={STATUS_LABEL[request.status]} tone={STATUS_TONE[request.status]} />
      </View>

      <Muted>Requested {formatRelative(request.createdAt)}</Muted>

      {request.message ? <Text style={styles.message}>{request.message}</Text> : null}

      {request.status === CollaborationStatus.Pending ? (
        <View style={styles.actions}>
          <Button
            label="Accept"
            busy={busy}
            style={styles.action}
            onPress={() => respond('accept')}
          />
          <Button
            label="Reject"
            variant="danger"
            busy={busy}
            style={styles.action}
            onPress={() => respond('reject')}
          />
        </View>
      ) : null}
    </Card>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },
    name: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
    },
    message: {
      color: colors.text,
      fontSize: fontSize.sm,
      lineHeight: 20,
      marginTop: spacing.sm,
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    action: {
      flex: 1,
    },
  });
