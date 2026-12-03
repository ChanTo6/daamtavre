import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fontSize } from '../theme/theme';
import { useTheme } from '../theme/theme-context';
import { useT } from '../i18n/i18n-context';

/**
 * Read-only when `onRate` is omitted. Half stars aren't represented - the API stores whole
 * scores and the web app rounds the same way, so a 3.6 average shows four filled stars.
 */
export function Stars({
  rating,
  size = fontSize.md,
  onRate,
  disabled = false,
}: {
  rating: number;
  size?: number;
  onRate?: (score: number) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const t = useT();
  const filledCount = Math.round(rating);

  return (
    <View style={styles.row} accessibilityRole={onRate ? 'radiogroup' : 'image'}>
      {[1, 2, 3, 4, 5].map((score) => {
        const star = (
          <Text
            key={score}
            style={[
              styles.star,
              { fontSize: size, color: score <= filledCount ? colors.warning : colors.textFaint },
            ]}
          >
            ★
          </Text>
        );

        if (!onRate) return star;

        return (
          <Pressable
            key={score}
            accessibilityRole="radio"
            accessibilityState={{ selected: score <= filledCount, disabled }}
            accessibilityLabel={t('rating.rateN', { score })}
            disabled={disabled}
            onPress={() => onRate(score)}
            hitSlop={6}
          >
            {star}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  star: {
    fontWeight: '700',
  },
});
