import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, StyleSheet, Text } from 'react-native';
import { PRIVACY_POLICY_URL } from '../api/config';
import { useAuth } from '../auth/auth-context';
import { messageOf } from '../hooks/use-async';
import { Brand } from '../components/brand';
import { LanguagePicker } from '../components/language-picker';
import { Button, Card, Checkbox, Field, Heading, Screen } from '../components/ui';
import { useT } from '../i18n/i18n-context';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

/** Must match the API's AccountRules.MinimumAge. */
const MINIMUM_AGE = 16;

export default function RegisterScreen() {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const { register } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [oldEnough, setOldEnough] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    // Mirrors the server's RegisterRequest annotations so an obvious mistake doesn't cost
    // a round trip; the server remains the authority either way.
    if (!displayName.trim()) {
      setError(t('register.missingName'));
      return;
    }
    if (!email.trim()) {
      setError(t('register.missingEmail'));
      return;
    }
    if (password.length < 8) {
      setError(t('password.tooShort'));
      return;
    }
    if (!oldEnough) {
      setError(t('register.ageRequired', { age: MINIMUM_AGE }));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await register(email.trim(), password, displayName.trim(), oldEnough);
      router.dismissAll();
      router.replace('/(tabs)');
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen scroll>
        <Brand />
        <Card>
          <Heading>{t('register.title')}</Heading>
          <Field
            label={t('register.displayName')}
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={100}
            placeholder={t('register.displayNamePlaceholder')}
          />
          <Field
            label={t('common.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="you@example.com"
          />
          <Field
            label={t('common.password')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            hint={t('password.hint')}
            onSubmitEditing={submit}
            returnKeyType="go"
          />
          <Checkbox
            label={t('register.ageConfirm', { age: MINIMUM_AGE })}
            checked={oldEnough}
            onChange={setOldEnough}
          />
          <Text style={styles.legal}>
            {t('register.privacyNote')}{' '}
            <Text
              style={styles.legalLink}
              accessibilityRole="link"
              onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
            >
              {t('profile.privacy')}
            </Text>
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={t('register.submit')} onPress={submit} busy={submitting} />
          <Link href="/login" style={styles.link}>
            <Text style={styles.linkText}>{t('register.haveAccount')}</Text>
          </Link>
        </Card>
        <LanguagePicker />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: colors.bg },
    link: {
      marginTop: spacing.lg,
      alignSelf: 'center',
    },
    linkText: {
      color: colors.accentStrong,
      fontSize: fontSize.sm,
      fontWeight: '600',
    },
    legal: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
      lineHeight: 18,
      marginBottom: spacing.md,
    },
    legalLink: {
      color: colors.accentStrong,
      fontWeight: '600',
    },
    error: {
      color: colors.danger,
      fontSize: fontSize.sm,
      marginBottom: spacing.md,
    },
  });
