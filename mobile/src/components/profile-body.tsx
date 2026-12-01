import { StyleSheet, Text, View } from 'react-native';
import type { ProfileDto } from '../api/types';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';
import { formatDate } from './format';
import { ProjectCard } from './project-card';
import { Heading, Muted } from './ui';

/** Shared by the "my profile" tab and the public `/profile/[userId]` route. */
export function ProfileBody({ profile }: { profile: ProfileDto }) {
  const styles = useThemedStyles(createStyles);
  const { stats } = profile;

  return (
    <View>
      <Heading>{profile.displayName}</Heading>
      <Muted>Member since {formatDate(profile.memberSince)}</Muted>
      {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

      <View style={styles.statsGrid}>
        <Stat label="Projects" value={stats.projectsOwned} />
        <Stat label="Published" value={stats.projectsPublished} />
        <Stat label="Collaborations" value={stats.collaborationsCount} />
        <Stat label="Forks received" value={stats.forksReceived} />
        <Stat
          label="Avg. rating"
          value={
            stats.averageRatingReceived === null ? '—' : stats.averageRatingReceived.toFixed(1)
          }
        />
      </View>

      <Heading level={2}>Projects</Heading>
      {profile.projects.length === 0 ? (
        <Muted>Nothing here yet.</Muted>
      ) : (
        profile.projects.map((project) => <ProjectCard key={project.id} project={project} />)
      )}

      <View style={{ height: spacing.lg }} />

      <Heading level={2}>Collaborations</Heading>
      {profile.collaborations.length === 0 ? (
        <Muted>No accepted collaborations yet.</Muted>
      ) : (
        profile.collaborations.map((project) => <ProjectCard key={project.id} project={project} />)
      )}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    bio: {
      color: colors.text,
      fontSize: fontSize.base,
      lineHeight: 22,
      marginTop: spacing.md,
    },
    statsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginVertical: spacing.lg,
    },
    stat: {
      minWidth: 96,
      flexGrow: 1,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.md,
      paddingVertical: spacing.md,
      alignItems: 'center',
    },
    statValue: {
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    statLabel: {
      color: colors.textFaint,
      fontSize: fontSize.xs,
      marginTop: 2,
    },
  });
