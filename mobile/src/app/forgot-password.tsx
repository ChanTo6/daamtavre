import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { account } from '../api/endpoints';
import { Button, Card, Field, Heading, Muted, Screen } from '../components/ui';
import { messageOf } from '../hooks/use-async';
import { useT } from '../i18n/i18n-context';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

export default function ForgotPasswordScreen() {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!email.trim()) {
      setError(t('register.missingEmail'));
      return;
    }

    setBusy(true);
    setError(null);
    account
      .forgotPassword(email.trim())
      .then(() => setSent(true))
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  if (sent) {
    return (
      <Screen scroll>
        <Card>
          <Heading>{t('forgot.sentTitle')}</Heading>
          <Text style={styles.body}>{t('forgot.sentBody', { email: email.trim() })}</Text>
          <Muted>{t('forgot.sentHelp')}</Muted>
          <Button label={t('forgot.backToLogin')} onPress={() => router.replace('/login')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Card>
        <Heading>{t('forgot.title')}</Heading>
        <Muted>{t('forgot.body')}</Muted>

        <Field
          label={t('common.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          placeholder="you@example.com"
          error={error}
          onSubmitEditing={submit}
          returnKeyType="send"
        />

        <Button label={t('forgot.submit')} onPress={submit} busy={busy} />
      </Card>
    </Screen>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    body: {
      color: colors.text,
      fontSize: fontSize.base,
      lineHeight: 22,
      marginBottom: spacing.md,
    },
  });
