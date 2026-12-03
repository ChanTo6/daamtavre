import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { moderation } from '../api/endpoints';
import { ReportReason, ReportTargetType } from '../api/types';
import { messageOf } from '../hooks/use-async';
import { radius, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';
import { useToast } from './toast';
import { Button, Chip, Field, Heading, Muted } from './ui';
import { useT } from '../i18n/i18n-context';
import { REPORT_REASON_LABELS } from '../i18n/labels';

const REASONS = [
  ReportReason.Spam,
  ReportReason.Harassment,
  ReportReason.HateSpeech,
  ReportReason.SexualContent,
  ReportReason.Violence,
  ReportReason.Copyright,
  ReportReason.Other,
];

/**
 * Reporting flow required by Play's and Apple's user-generated-content policies. Kept as a
 * modal rather than a route so it can be raised from anywhere the content is shown without
 * losing the reader's place.
 */
export function ReportDialog({
  visible,
  targetType,
  targetId,
  targetLabel,
  onClose,
}: {
  visible: boolean;
  targetType: ReportTargetType;
  targetId: number;
  targetLabel: string;
  onClose: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setReason(null);
    setDetails('');
    setError(null);
    onClose();
  };

  const submit = () => {
    if (reason === null) {
      setError(t('report.pickReason'));
      return;
    }

    setBusy(true);
    setError(null);
    moderation
      .report({ targetType, targetId, reason, details: details.trim() || null })
      .then(() => {
        toast.show(t('report.sent'), 'success');
        close();
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close}>
        {/* Stops a tap inside the sheet from closing it via the backdrop handler. */}
        <Pressable style={styles.sheet} onPress={() => {}}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Heading level={2}>{t('report.title')}</Heading>
            <Muted>{targetLabel}</Muted>

            <View style={styles.reasons}>
              {REASONS.map((value) => (
                <Chip
                  key={value}
                  label={t(REPORT_REASON_LABELS[value])}
                  tone={reason === value ? 'accent' : 'neutral'}
                  selected={reason === value}
                  onPress={() => setReason(value)}
                />
              ))}
            </View>

            <Field
              label={t('report.details')}
              value={details}
              onChangeText={setDetails}
              multiline
              maxLength={1000}
              placeholder={t('common.optional')}
              error={error}
            />

            <Button label={t('report.submit')} onPress={submit} busy={busy} />
            <View style={{ height: spacing.sm }} />
            <Button label={t('common.cancel')} variant="ghost" onPress={close} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'center',
      padding: spacing.lg,
    },
    sheet: {
      maxHeight: '85%',
      width: '100%',
      maxWidth: 520,
      alignSelf: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.lg,
    },
    reasons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginVertical: spacing.lg,
    },
  });
