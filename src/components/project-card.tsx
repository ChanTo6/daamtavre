import { Link } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  PROJECT_STATUS_LABELS,
  PROJECT_TYPE_LABELS,
  type MusicProjectSummaryDto,
} from '../api/types';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';
import { formatRelative } from './format';
import { Chip } from './ui';
import { Stars } from './stars';

export function ProjectCard({ project }: { project: MusicProjectSummaryDto }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Link href={`/project/${project.id}`} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${project.title} by ${project.ownerDisplayName}`}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.headerRow}>
          <Text style={styles.title} numberOfLines={2}>
            {project.title}
          </Text>
          {!project.isPublished && <Chip label="Draft" tone="warning" />}
        </View>

        <Text style={styles.byline}>
          by {project.ownerDisplayName} · {formatRelative(project.createdAt)}
        </Text>

        {project.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {project.description}
          </Text>
        ) : null}

        <View style={styles.chipRow}>
          <Chip label={PROJECT_TYPE_LABELS[project.projectType]} tone="accent" />
          <Chip label={PROJECT_STATUS_LABELS[project.status]} />
          {project.genre ? <Chip label={project.genre} /> : null}
          {project.isOpenForRemix ? <Chip label="Open for remix" tone="success" /> : null}
        </View>

        {project.parentProjectTitle ? (
          <Text style={styles.lineage} numberOfLines={1}>
            ↳ forked from {project.parentProjectTitle}
            {project.originalAuthorDisplayName
              ? ` · original by ${project.originalAuthorDisplayName}`
              : ''}
          </Text>
        ) : null}

        <View style={styles.footerRow}>
          <Stars rating={project.averageRating} size={fontSize.base} />
          <Text style={styles.ratingText}>
            {project.ratingsCount > 0
              ? `${project.averageRating.toFixed(1)} (${project.ratingsCount})`
              : 'Not rated yet'}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.md,
      gap: spacing.sm,
      ...(Platform.OS === 'web' ? { cursor: 'pointer' as const } : null),
    },
    pressed: {
      backgroundColor: colors.surfaceHover,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    title: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    byline: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
    },
    description: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      lineHeight: 20,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    lineage: {
      color: colors.accent2,
      fontSize: fontSize.xs,
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    ratingText: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
    },
  });
