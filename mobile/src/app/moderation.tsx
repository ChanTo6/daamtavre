import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../api/client';
import { admin } from '../api/endpoints';
import { ReportStatus, ReportTargetType, type ContentReportDto } from '../api/types';
import { useAuth } from '../auth/auth-context';
import { formatRelative } from '../components/format';
import { RequireAuth } from '../components/require-auth';
import { useToast } from '../components/toast';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  Heading,
  Loading,
  Muted,
  Screen,
} from '../components/ui';
import { messageOf } from '../hooks/use-async';
import { usePagedList } from '../hooks/use-paged-list';
import { useT } from '../i18n/i18n-context';
import { REPORT_REASON_LABELS, REPORT_STATUS_LABELS } from '../i18n/labels';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

export default function ModerationScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('moderation.signInRequired')}>
      <Moderation />
    </RequireAuth>
  );
}

/**
 * The report queue. Play requires reports to be acted on, not just collected; this is where
 * that happens. The server checks the moderator role and 2FA on every call, so this screen
 * only decides what to show.
 */
function Moderation() {
  const t = useT();
  const { user } = useAuth();
  const [status, setStatus] = useState<ReportStatus | null>(ReportStatus.Pending);

  const list = usePagedList(
    useCallback(
      (page: number, signal: AbortSignal) => admin.reports(status, page, signal),
      [status],
    ),
  );

  if (!user?.isModerator) {
    return (
      <Screen>
        <EmptyState title={t('moderation.notModerator')} />
      </Screen>
    );
  }

  if (!user.twoFactorEnabled) {
    return (
      <Screen scroll>
        <Card>
          <Heading level={2}>{t('moderation.needs2faTitle')}</Heading>
          <Muted>{t('twoFactor.moderatorRequired')}</Muted>
          <View style={{ height: spacing.md }} />
          <Button label={t('profile.security')} onPress={() => router.push('/account/security')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
        <Chip
          label={t(REPORT_STATUS_LABELS[ReportStatus.Pending])}
          tone="accent"
          selected={status === ReportStatus.Pending}
          onPress={() => setStatus(ReportStatus.Pending)}
        />
        <Chip
          label={t('moderation.all')}
          tone="accent"
          selected={status === null}
          onPress={() => setStatus(null)}
        />
      </View>

      {list.loading && list.items.length === 0 ? (
        <Loading />
      ) : list.error && list.items.length === 0 ? (
        <ErrorState message={list.error} onRetry={list.refresh} />
      ) : list.items.length === 0 ? (
        <EmptyState title={t('moderation.empty')} />
      ) : (
        <>
          <Muted>{t('moderation.count', { count: list.totalCount })}</Muted>
          <View style={{ height: spacing.sm }} />
          {list.items.map((report) => (
            <ReportCard key={report.id} report={report} onResolved={list.refresh} />
          ))}
          {list.hasMore ? (
            <Button
              label={t('common.loadMore')}
              variant="secondary"
              busy={list.loadingMore}
              onPress={list.loadMore}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

function ReportCard({ report, onResolved }: { report: ContentReportDto; onResolved: () => void }) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'uphold' | 'dismiss' | null>(null);

  const resolve = (uphold: boolean) => {
    setBusy(uphold ? 'uphold' : 'dismiss');
    admin
      .resolve(report.id, uphold, note.trim() || null)
      .then(() => {
        toast.show(uphold ? t('moderation.upheld') : t('moderation.dismissed'), 'success');
        onResolved();
      })
      .catch((caught) => {
        const message =
          caught instanceof ApiError && caught.code === 'two_factor_required'
            ? t('twoFactor.moderatorRequired')
            : messageOf(caught);
        toast.show(message, 'error');
      })
      .finally(() => setBusy(null));
  };

  const isPending = report.status === ReportStatus.Pending;
  const isProject = report.targetType === ReportTargetType.Project;

  return (
    <Card>
      <View style={styles.headerRow}>
        <Chip label={t(REPORT_REASON_LABELS[report.reason])} tone="danger" />
        <Chip label={isProject ? t('moderation.project') : t('moderation.comment')} />
        {!isPending ? <Chip label={t(REPORT_STATUS_LABELS[report.status])} tone="success" /> : null}
      </View>

      <Muted>
        {t('moderation.reportedBy', {
          name: report.reporterDisplayName || t('common.deletedUser'),
          when: formatRelative(report.createdAt),
        })}
      </Muted>

      {report.details ? <Text style={styles.details}>“{report.details}”</Text> : null}

      <View style={styles.target}>
        {report.targetExists ? (
          <Text style={styles.targetText}>{report.targetSummary}</Text>
        ) : (
          <Muted>{t('moderation.targetGone')}</Muted>
        )}
      </View>

      {isProject && report.targetExists ? (
        <Button
          label={t('moderation.openProject')}
          variant="ghost"
          onPress={() => router.push(`/project/${report.targetId}`)}
        />
      ) : null}

      {isPending ? (
        <>
          <Field
            label={t('moderation.note')}
            value={note}
            onChangeText={setNote}
            maxLength={1000}
            multiline
          />
          <Muted style={{ marginBottom: spacing.sm }}>
            {isProject ? t('moderation.upholdProjectHint') : t('moderation.upholdCommentHint')}
          </Muted>
          <Button
            label={t('moderation.uphold')}
            variant="danger"
            busy={busy === 'uphold'}
            disabled={busy !== null}
            onPress={() => resolve(true)}
          />
          <View style={{ height: spacing.sm }} />
          <Button
            label={t('moderation.dismiss')}
            variant="secondary"
            busy={busy === 'dismiss'}
            disabled={busy !== null}
            onPress={() => resolve(false)}
          />
        </>
      ) : report.resolutionNote ? (
        <Muted>{t('moderation.noteLabel', { note: report.resolutionNote })}</Muted>
      ) : null}
    </Card>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    details: {
      color: colors.text,
      fontSize: fontSize.sm,
      fontStyle: 'italic',
      marginTop: spacing.sm,
    },
    target: {
      borderLeftWidth: 3,
      borderLeftColor: colors.border,
      paddingLeft: spacing.md,
      marginVertical: spacing.md,
    },
    targetText: {
      color: colors.text,
      fontSize: fontSize.sm,
      lineHeight: 20,
    },
  });
