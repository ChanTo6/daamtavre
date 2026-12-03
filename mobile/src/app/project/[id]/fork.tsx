import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { projects as projectsApi } from '../../../api/endpoints';
import { DerivationType } from '../../../api/types';
import { RequireAuth } from '../../../components/require-auth';
import { useToast } from '../../../components/toast';
import { Button, Card, Chip, Field, Heading, Muted, Screen } from '../../../components/ui';
import { messageOf, useAsync } from '../../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../../theme/theme';
import { useThemedStyles } from '../../../theme/theme-context';
import { useT } from '../../../i18n/i18n-context';
import { DERIVATION_TYPE_LABELS } from '../../../i18n/labels';

const DERIVATION_TYPES = [DerivationType.Continuation, DerivationType.Collaboration];

export default function ForkScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('fork.signInRequired')}>
      <Fork />
    </RequireAuth>
  );
}

function Fork() {
  const t = useT();
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ id: string }>();
  const projectId = Number(params.id);
  const toast = useToast();

  const source = useAsync(
    useCallback((signal: AbortSignal) => projectsApi.detail(projectId, signal), [projectId]),
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [derivationType, setDerivationType] = useState<DerivationType>(DerivationType.Continuation);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!title.trim()) {
      setError(t('create.missingTitle'));
      return;
    }

    setBusy(true);
    setError(null);
    projectsApi
      .fork(projectId, {
        title: title.trim(),
        description: description.trim() || null,
        derivationType,
      })
      .then((fork) => {
        toast.show(t('fork.done'), 'success');
        router.replace(`/project/${fork.id}`);
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card>
        <Heading>{t('screens.forkProject')}</Heading>
        {source.data ? (
          <Muted>
            {t('fork.intro', { title: source.data.title, owner: source.data.ownerDisplayName })}
          </Muted>
        ) : null}

        <View style={{ height: spacing.lg }} />

        <Field
          label={`${t('fork.yourTitle')} *`}
          value={title}
          onChangeText={setTitle}
          maxLength={150}
          placeholder={t('fork.titlePlaceholder')}
        />

        <Field
          label={t('create.description')}
          value={description}
          onChangeText={setDescription}
          maxLength={5000}
          multiline
          placeholder={t('fork.descriptionPlaceholder')}
        />

        <Text style={styles.label}>{t('fork.how')} *</Text>
        <View style={styles.chipRow}>
          {DERIVATION_TYPES.map((type) => (
            <Chip
              key={type}
              label={t(DERIVATION_TYPE_LABELS[type])}
              tone={derivationType === type ? 'accent' : 'neutral'}
              selected={derivationType === type}
              onPress={() => setDerivationType(type)}
            />
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button label={t('fork.submit')} onPress={submit} busy={busy} />
      </Card>
    </Screen>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    label: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      fontWeight: '600',
      marginBottom: spacing.sm,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.lg,
    },
    error: {
      color: colors.danger,
      fontSize: fontSize.sm,
      marginBottom: spacing.md,
    },
  });
