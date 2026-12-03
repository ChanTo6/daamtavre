import { Image, StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing, type Palette } from '../theme/theme';
import { useT } from '../i18n/i18n-context';
import { useThemedStyles } from '../theme/theme-context';

/**
 * App mark + wordmark, shown at the top of the auth screens. Reuses the launcher icon
 * rather than re-drawing the logo, so the two never drift apart.
 */
export function Brand({ tagline }: { tagline?: string }) {
  const styles = useThemedStyles(createStyles);
  const t = useT();

  return (
    <View style={styles.wrap}>
      <Image
        source={require('../../assets/images/icon.png')}
        style={styles.logo}
        accessibilityLabel={t('app.name')}
      />
      <Text style={styles.wordmark}>{t('app.name')}</Text>
      {tagline ? <Text style={styles.tagline}>{tagline}</Text> : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: {
      alignItems: 'center',
      marginTop: spacing.xl,
      marginBottom: spacing.lg,
      gap: spacing.sm,
    },
    logo: {
      width: 76,
      height: 76,
      borderRadius: radius.lg,
    },
    wordmark: {
      color: colors.text,
      fontSize: fontSize.xl,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    tagline: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      textAlign: 'center',
    },
  });
