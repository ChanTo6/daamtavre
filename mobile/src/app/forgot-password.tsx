import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { account } from '../api/endpoints';
import { Button, Card, Field, Heading, Muted, Screen } from '../components/ui';
import { messageOf } from '../hooks/use-async';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

export default function ForgotPasswordScreen() {
  const styles = useThemedStyles(createStyles);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!email.trim()) {
      setError('Enter your email address.');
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
          <Heading>Check your email</Heading>
          <Text style={styles.body}>
            If there&apos;s an account for {email.trim()}, a reset link is on its way. The link
            expires shortly, so use it soon.
          </Text>
          <Muted>
            Nothing arrived? Check spam, then try again — we don&apos;t say whether an address is
            registered, so this screen looks the same either way.
          </Muted>
          <Button label="Back to sign in" onPress={() => router.replace('/login')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Card>
        <Heading>Reset your password</Heading>
        <Muted>We&apos;ll email you a link to choose a new one.</Muted>

        <Field
          label="Email"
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

        <Button label="Send reset link" onPress={submit} busy={busy} />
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
