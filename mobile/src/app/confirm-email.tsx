import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { account } from '../api/endpoints';
import { useAuth } from '../auth/auth-context';
import { Button, Card, Heading, Loading, Muted, Screen } from '../components/ui';
import { messageOf } from '../hooks/use-async';
import { useT } from '../i18n/i18n-context';

/**
 * Opened from the link in the confirmation email: `https://<domain>/confirm-email?userId=…
 * &token=…`. Like the reset link it is https rather than a custom scheme, so it reaches the
 * app through App Links on a phone and opens the web build everywhere else.
 */
export default function ConfirmEmailScreen() {
  const t = useT();
  const { user, refreshUser } = useAuth();
  const params = useLocalSearchParams<{ userId?: string; token?: string }>();
  const userId = params.userId ?? '';
  const token = params.token ?? '';
  const incomplete = !userId || !token;

  const [state, setState] = useState<'working' | 'done' | 'failed'>(
    incomplete ? 'failed' : 'working',
  );
  const [serverError, setError] = useState<string | null>(null);
  const error = incomplete ? t('emailConfirm.incomplete') : serverError;

  useEffect(() => {
    if (!userId || !token) return;

    let cancelled = false;
    account
      .confirmEmail(userId, token)
      .then(async () => {
        if (cancelled) return;
        setState('done');
        // Only matters if the person is signed in on this device, but harmless otherwise.
        await refreshUser();
      })
      .catch((caught) => {
        if (cancelled) return;
        setState('failed');
        setError(messageOf(caught));
      });

    return () => {
      cancelled = true;
    };
    // Runs once per link; `t` and refreshUser changing must not resend the token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, token]);

  if (state === 'working') {
    return (
      <Screen>
        <Loading label={t('emailConfirm.working')} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Card>
        <Heading>
          {state === 'done' ? t('emailConfirm.doneTitle') : t('emailConfirm.failedTitle')}
        </Heading>
        <Muted>{state === 'done' ? t('emailConfirm.doneBody') : error}</Muted>
        <Button
          label={user ? t('common.continue') : t('login.submit')}
          onPress={() => {
            router.dismissAll();
            router.replace(user ? '/(tabs)' : '/login');
          }}
        />
      </Card>
    </Screen>
  );
}
