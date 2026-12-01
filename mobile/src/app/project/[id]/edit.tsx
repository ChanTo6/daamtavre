import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { projects as projectsApi } from '../../../api/endpoints';
import {
  PROJECT_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
  ProjectStatus,
  ProjectType,
  type MusicProjectDetailDto,
} from '../../../api/types';
import { RequireAuth } from '../../../components/require-auth';
import { useToast } from '../../../components/toast';
import {
  Button,
  Card,
  Chip,
  ErrorState,
  Field,
  Heading,
  Loading,
  Muted,
  Screen,
} from '../../../components/ui';
import { messageOf, useAsync } from '../../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../../theme/theme';
import { useTheme, useThemedStyles } from '../../../theme/theme-context';

const PROJECT_TYPES = [ProjectType.LyricsOnly, ProjectType.BeatOnly, ProjectType.PartialBoth];
const PROJECT_STATUSES = [
  ProjectStatus.Open,
  ProjectStatus.InProgress,
  ProjectStatus.Completed,
  ProjectStatus.Closed,
];

export default function EditProjectScreen() {
  return (
    <RequireAuth message="Sign in to edit this project.">
      <EditProject />
    </RequireAuth>
  );
}

/** The mobile equivalent of the inline edit form on the web app's project detail page. */
function EditProject() {
  const params = useLocalSearchParams<{ id: string }>();
  const projectId = Number(params.id);

  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => projectsApi.detail(projectId, signal), [projectId]),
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
        <ErrorState message={error ?? 'Project not found.'} onRetry={reload} />
      </Screen>
    );
  }

  // Fields initialize from props, so the form only mounts once the project has loaded.
  return <EditProjectForm project={data} />;
}

function EditProjectForm({ project }: { project: MusicProjectDetailDto }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const toast = useToast();

  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description ?? '');
  const [genre, setGenre] = useState(project.genre ?? '');
  const [projectType, setProjectType] = useState<ProjectType>(project.projectType);
  const [status, setStatus] = useState<ProjectStatus>(project.status);
  const [isOpenForRemix, setIsOpenForRemix] = useState(project.isOpenForRemix);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!title.trim()) {
      setError('Title is required.');
      return;
    }

    setBusy(true);
    setError(null);
    projectsApi
      .update(project.id, {
        title: title.trim(),
        description: description.trim() || null,
        genre: genre.trim() || null,
        projectType,
        status,
        isOpenForRemix,
      })
      .then(() => {
        toast.show('Project updated.', 'success');
        router.back();
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card>
        <Heading>Edit project</Heading>

        <Field label="Title *" value={title} onChangeText={setTitle} maxLength={150} />

        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          maxLength={5000}
          multiline
        />

        <Field label="Genre" value={genre} onChangeText={setGenre} maxLength={50} />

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

        <Text style={styles.label}>Status *</Text>
        <View style={styles.chipRow}>
          {PROJECT_STATUSES.map((value) => (
            <Chip
              key={value}
              label={PROJECT_STATUS_LABELS[value]}
              tone={status === value ? 'accent' : 'neutral'}
              selected={status === value}
              onPress={() => setStatus(value)}
            />
          ))}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Open for remix</Text>
            <Muted>Lets others fork this and build on it once published.</Muted>
          </View>
          <Switch
            value={isOpenForRemix}
            onValueChange={setIsOpenForRemix}
            trackColor={{ true: colors.accent, false: colors.border }}
            thumbColor={colors.text}
          />
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button label="Save changes" onPress={submit} busy={busy} />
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
