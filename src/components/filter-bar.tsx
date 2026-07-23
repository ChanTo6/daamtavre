import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { PROJECT_TYPE_LABELS, ProjectType } from '../api/types';
import { colors, fontSize, radius, spacing } from '../theme/theme';
import { Chip } from './ui';

const PROJECT_TYPES = [ProjectType.LyricsOnly, ProjectType.BeatOnly, ProjectType.PartialBoth];

export function FilterBar({
  search,
  onSearchChange,
  projectType,
  onProjectTypeChange,
}: {
  search?: string;
  onSearchChange?: (value: string) => void;
  projectType: ProjectType | undefined;
  onProjectTypeChange: (value: ProjectType | undefined) => void;
}) {
  return (
    <View style={styles.container}>
      {onSearchChange ? (
        <TextInput
          value={search}
          onChangeText={onSearchChange}
          placeholder="Search projects, genres, people…"
          placeholderTextColor={colors.textFaint}
          selectionColor={colors.accentStrong}
          accessibilityLabel="Search projects"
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
          label="All types"
          tone={projectType === undefined ? 'accent' : 'neutral'}
          selected={projectType === undefined}
          onPress={() => onProjectTypeChange(undefined)}
        />
        {PROJECT_TYPES.map((type) => (
          <Chip
            key={type}
            label={PROJECT_TYPE_LABELS[type]}
            tone={projectType === type ? 'accent' : 'neutral'}
            selected={projectType === type}
            onPress={() => onProjectTypeChange(projectType === type ? undefined : type)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
