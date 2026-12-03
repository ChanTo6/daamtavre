import { StyleSheet, Text, View } from 'react-native';
import type { ProfileDto } from '../api/types';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';
import { formatDate } from './format';
import { ProjectCard } from './project-card';
import { Heading, Muted } from './ui';
import { useT } from '../i18n/i18n-context';

/** Shared by the "my profile" tab and the public `/profile/[userId]` route. */
export function ProfileBody({ profile }: { profile: ProfileDto }) {
  const t = useT();
  const styles = useThemedStyles(createStyles);
  const { stats } = profile;

  return (
    <View>
      <Heading>{profile.displayName}</Heading>
      <Muted>{t('profile.memberSince', { date: formatDate(profile.memberSince) })}</Muted>
      {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

      <View style={styles.statsGrid}>
        <Stat label={t('tabs.projects')} value={stats.projectsOwned} />
        <Stat label={t('projects.published')} value={stats.projectsPublished} />
        <Stat label={t('profile.collaborations')} value={stats.collaborationsCount} />
        <Stat label={t('profile.forksReceived')} value={stats.forksReceived} />
        <Stat
          label={t('profile.avgRating')}
          value={
            stats.averageRatingReceived === null ? '—' : stats.averageRatingReceived.toFixed(1)
          }
        />
      </View>

      <Heading level={2}>{t('tabs.projects')}</Heading>
      {profile.projects.length === 0 ? (
        <Muted>{t('profile.nothingYet')}</Muted>
      ) : (
        profile.projects.map((project) => <ProjectCard key={project.id} project={project} />)
      )}

      <View style={{ height: spacing.lg }} />

      <Heading level={2}>{t('profile.collaborations')}</Heading>
      {profile.collaborations.length === 0 ? (
        <Muted>{t('profile.noCollaborations')}</Muted>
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
