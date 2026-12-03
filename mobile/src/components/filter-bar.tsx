import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { ProjectStatus, ProjectType } from '../api/types';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useTheme, useThemedStyles } from '../theme/theme-context';
import { Chip } from './ui';
import { useT } from '../i18n/i18n-context';
import { PROJECT_STATUS_LABELS, PROJECT_TYPE_LABELS } from '../i18n/labels';

const PROJECT_TYPES = [ProjectType.LyricsOnly, ProjectType.BeatOnly, ProjectType.PartialBoth];
const PROJECT_STATUSES = [
  ProjectStatus.Open,
  ProjectStatus.InProgress,
  ProjectStatus.Completed,
  ProjectStatus.Closed,
];

export function FilterBar({
  search,
  onSearchChange,
  projectType,
  onProjectTypeChange,
  status,
  onStatusChange,
}: {
  search?: string;
  onSearchChange?: (value: string) => void;
  projectType: ProjectType | undefined;
  onProjectTypeChange: (value: ProjectType | undefined) => void;
  /** Omit both to hide the status row - only the projects list filters on it. */
  status?: ProjectStatus | undefined;
  onStatusChange?: (value: ProjectStatus | undefined) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      {onSearchChange ? (
        <TextInput
          value={search}
          onChangeText={onSearchChange}
          placeholder={t('search.placeholder')}
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.accentStrong}
          accessibilityLabel={t('screens.search')}
          returnKeyType="search"
          style={styles.search}
        />
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
      >
        <Chip
          label={t('filter.allTypes')}
          tone={projectType === undefined ? 'accent' : 'neutral'}
          selected={projectType === undefined}
          onPress={() => onProjectTypeChange(undefined)}
        />
        {PROJECT_TYPES.map((type) => (
          <Chip
            key={type}
            label={t(PROJECT_TYPE_LABELS[type])}
            tone={projectType === type ? 'accent' : 'neutral'}
            selected={projectType === type}
            onPress={() => onProjectTypeChange(projectType === type ? undefined : type)}
          />
        ))}
      </ScrollView>

      {onStatusChange ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          <Chip
            label={t('filter.allStatuses')}
            tone={status === undefined ? 'accent' : 'neutral'}
            selected={status === undefined}
            onPress={() => onStatusChange(undefined)}
          />
          {PROJECT_STATUSES.map((value) => (
            <Chip
              key={value}
              label={t(PROJECT_STATUS_LABELS[value])}
              tone={status === value ? 'accent' : 'neutral'}
              selected={status === value}
              onPress={() => onStatusChange(status === value ? undefined : value)}
            />
          ))}
        </ScrollView>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    container: {
      gap: spacing.md,
      marginBottom: spacing.md,
    },
    search: {
      backgroundColor: colors.surface2,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      color: colors.text,
      fontSize: fontSize.base,
      paddingHorizontal: spacing.md,
      minHeight: 44,
    },
    chips: {
      flexDirection: 'row',
      gap: spacing.xs,
      paddingRight: spacing.lg,
    },
  });
