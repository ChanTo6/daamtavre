import { StyleSheet, View } from 'react-native';
import { LANGUAGES, useI18n } from '../i18n/i18n-context';
import { spacing } from '../theme/theme';
import { Chip } from './ui';

/** Each language is labelled in itself, so it can be found from any starting language. */
export function LanguagePicker() {
  const { language, setLanguage, t } = useI18n();

  return (
    <View
      style={styles.row}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('language.title')}
    >
      {LANGUAGES.map((option) => (
        <Chip
          key={option.code}
          label={option.nativeName}
          tone="accent"
          selected={language === option.code}
          onPress={() => setLanguage(option.code)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginVertical: spacing.sm,
  },
});
