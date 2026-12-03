import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { account } from '../api/endpoints';
import { useToast } from '../components/toast';
import { Button, Card, Field, Heading, Muted, Screen } from '../components/ui';
import { messageOf } from '../hooks/use-async';
import { useT } from '../i18n/i18n-context';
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
  const t = useT();

  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const token = params.token ?? '';

  const submit = () => {
    if (!token) {
      setError(t('reset.incomplete'));
      return;
    }
    if (password.length < 8) {
      setError(t('password.tooShort'));
      return;
    }

    setBusy(true);
    setError(null);
    account
      .resetPassword(email.trim(), token, password)
      .then(() => {
        toast.show(t('reset.done'), 'success');
        router.replace('/login');
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card>
        <Heading>{t('reset.title')}</Heading>

        {token ? null : (
          <>
            <Muted>{t('reset.needsLink')}</Muted>
            <View style={{ height: spacing.md }} />
          </>
        )}

        <Field
          label={t('common.email')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          editable={!params.email}
        />

        <Field
          label={t('security.newPassword')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          hint={t('password.hint')}
          error={error}
        />

        <Button
          label={t('security.changePassword')}
          onPress={submit}
          busy={busy}
          disabled={!token}
        />
      </Card>
    </Screen>
  );
}
