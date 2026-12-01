import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { account } from '../api/endpoints';
import { useToast } from '../components/toast';
import { Button, Card, Field, Heading, Muted, Screen } from '../components/ui';
import { messageOf } from '../hooks/use-async';
import { spacing } from '../theme/theme';

/**
 * Opened from the emailed link. The link is an https:// URL (never a custom scheme, which
 * any Android app can hijack to steal reset tokens): `https://<domain>/reset-password?
 * email=…&token=…`. On a device that has proved it owns the domain via App Links, the OS
 * hands that URL to this route; otherwise it opens the same page in the web app. Either way
 * the token and email arrive as query params.
 */
export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string; token?: string }>();
  const toast = useToast();

  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const token = params.token ?? '';

  const submit = () => {
    if (!token) {
      setError('This reset link is incomplete. Request a new one.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setBusy(true);
    setError(null);
    account
      .resetPassword(email.trim(), token, password)
      .then(() => {
        toast.show('Password changed. Sign in with your new one.', 'success');
        router.replace('/login');
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card>
        <Heading>Choose a new password</Heading>

        {token ? null : (
          <>
            <Muted>
              This screen needs the link from your email — open it there rather than typing the
              address by hand.
            </Muted>
            <View style={{ height: spacing.md }} />
          </>
        )}

        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!params.email}
        />

        <Field
          label="New password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          hint="At least 8 characters."
          error={error}
        />

        <Button label="Change password" onPress={submit} busy={busy} disabled={!token} />
      </Card>
    </Screen>
  );
}
