import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { projects as projectsApi } from '../../../api/endpoints';
import { DERIVATION_TYPE_LABELS, DerivationType } from '../../../api/types';
import { RequireAuth } from '../../../components/require-auth';
import { useToast } from '../../../components/toast';
import { Button, Card, Chip, Field, Heading, Muted, Screen } from '../../../components/ui';
import { messageOf, useAsync } from '../../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../../theme/theme';
import { useThemedStyles } from '../../../theme/theme-context';

const DERIVATION_TYPES = [DerivationType.Continuation, DerivationType.Collaboration];

export default function ForkScreen() {
  return (
    <RequireAuth message="Sign in to fork this project.">
      <Fork />
    </RequireAuth>
  );
}

function Fork() {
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
      setError('Give your version a title.');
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
        toast.show('Forked — the approved files were copied across.', 'success');
        router.replace(`/project/${fork.id}`);
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card>
        <Heading>Fork this project</Heading>
        {source.data ? (
          <Muted>
            You&apos;re continuing &ldquo;{source.data.title}&rdquo; by{' '}
            {source.data.ownerDisplayName}. Their approved files are copied into your fork and the
            original credit is kept.
          </Muted>
        ) : null}

        <View style={{ height: spacing.lg }} />

        <Field
          label="Your title *"
          value={title}
          onChangeText={setTitle}
          maxLength={150}
          placeholder="What are you calling your version?"
        />

        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          maxLength={5000}
          multiline
          placeholder="What are you adding or changing?"
        />

        <Text style={styles.label}>How are you building on it? *</Text>
        <View style={styles.chipRow}>
          {DERIVATION_TYPES.map((type) => (
            <Chip
              key={type}
              label={DERIVATION_TYPE_LABELS[type]}
              tone={derivationType === type ? 'accent' : 'neutral'}
              selected={derivationType === type}
              onPress={() => setDerivationType(type)}
            />
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button label="Create my fork" onPress={submit} busy={busy} />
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
