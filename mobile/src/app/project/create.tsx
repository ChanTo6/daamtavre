import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { projects as projectsApi } from '../../api/endpoints';
import { PROJECT_TYPE_LABELS, ProjectType } from '../../api/types';
import { RequireAuth } from '../../components/require-auth';
import { useToast } from '../../components/toast';
import { Button, Card, Chip, Field, Heading, Muted, Screen } from '../../components/ui';
import { messageOf } from '../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useTheme, useThemedStyles } from '../../theme/theme-context';

const PROJECT_TYPES = [ProjectType.LyricsOnly, ProjectType.BeatOnly, ProjectType.PartialBoth];

export default function CreateProjectScreen() {
  return (
    <RequireAuth message="Sign in to start a project.">
      <CreateProject />
    </RequireAuth>
  );
}

function CreateProject() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('');
  const [projectType, setProjectType] = useState<ProjectType>(ProjectType.LyricsOnly);
  const [isOpenForRemix, setIsOpenForRemix] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!title.trim()) {
      setError('Give your project a title.');
      return;
    }

    setBusy(true);
    setError(null);
    projectsApi
      .create({
        title: title.trim(),
        description: description.trim() || null,
        genre: genre.trim() || null,
        projectType,
        isOpenForRemix,
      })
      .then((created) => {
        toast.show('Project created — it starts as a draft.', 'success');
        router.replace(`/project/${created.id}`);
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card>
        <Heading>New project</Heading>

        <Field
          label="Title *"
          value={title}
          onChangeText={setTitle}
          maxLength={150}
          placeholder="What are you working on?"
        />

        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          maxLength={5000}
          multiline
          placeholder="What's done, and what still needs finishing?"
        />

        <Field
          label="Genre"
          value={genre}
          onChangeText={setGenre}
          maxLength={50}
          placeholder="Hip-hop, ambient, folk…"
        />

        <Text style={styles.label}>Project type *</Text>
        <View style={styles.chipRow}>
          {PROJECT_TYPES.map((type) => (
            <Chip
              key={type}
              label={PROJECT_TYPE_LABELS[type]}
              tone={projectType === type ? 'accent' : 'neutral'}
              selected={projectType === type}
              onPress={() => setProjectType(type)}
            />
          ))}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Open for remix</Text>
            <Muted>Lets others fork this and build on it once you publish.</Muted>
          </View>
          <Switch
            value={isOpenForRemix}
            onValueChange={setIsOpenForRemix}
            trackColor={{ true: colors.accent, false: colors.border }}
            thumbColor={colors.text}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button label="Create project" onPress={submit} busy={busy} />
        <View style={{ height: spacing.sm }} />
        <Muted>
          New projects start as drafts — only you and your collaborators can see them until you
          publish.
        </Muted>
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
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginBottom: spacing.lg,
    },
    switchLabel: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '600',
    },
    error: {
      color: colors.danger,
      fontSize: fontSize.sm,
      marginBottom: spacing.md,
    },
  });
