import { useCallback, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { account, auth as authApi } from '../../api/endpoints';
import type { TwoFactorSetup } from '../../api/types';
import { useAuth } from '../../auth/auth-context';
import { EmailConfirmationBanner } from '../../components/email-confirmation-banner';
import { RequireAuth } from '../../components/require-auth';
import { useToast } from '../../components/toast';
import {
  Button,
  Card,
  ErrorState,
  Field,
  Heading,
  Loading,
  Muted,
  Screen,
} from '../../components/ui';
import { messageOf, useAsync } from '../../hooks/use-async';
import { useT } from '../../i18n/i18n-context';
import { fontSize, radius, spacing, type Palette } from '../../theme/theme';
import { useThemedStyles } from '../../theme/theme-context';

export default function SecurityScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('security.signInRequired')}>
      <Security />
    </RequireAuth>
  );
}

function Security() {
  return (
    <Screen scroll>
      <EmailConfirmationBanner />
      <ChangePassword />
      <TwoFactor />
    </Screen>
  );
}

function ChangePassword() {
  const t = useT();
  const toast = useToast();
  const { adoptSession } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!current) {
      setError(t('security.enterCurrent'));
      return;
    }
    if (next.length < 8) {
      setError(t('password.tooShort'));
      return;
    }
    if (next !== repeat) {
      setError(t('security.mismatch'));
      return;
    }
    if (next === current) {
      setError(t('security.samePassword'));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      // The server ends every other session and hands this device a new one.
      await adoptSession(await authApi.changePassword(current, next));
      setCurrent('');
      setNext('');
      setRepeat('');
      toast.show(t('security.passwordChanged'), 'success');
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Heading level={2}>{t('security.changePassword')}</Heading>
      <Muted>{t('security.changePasswordBody')}</Muted>
      <View style={{ height: spacing.md }} />
      <Field
        label={t('security.currentPassword')}
        value={current}
        onChangeText={setCurrent}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
      />
      <Field
        label={t('security.newPassword')}
        value={next}
        onChangeText={setNext}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        hint={t('password.hint')}
      />
      <Field
        label={t('security.repeatPassword')}
        value={repeat}
        onChangeText={setRepeat}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={error}
        onSubmitEditing={submit}
        returnKeyType="go"
      />
      <Button label={t('security.changePassword')} onPress={submit} busy={busy} />
    </Card>
  );
}

function TwoFactor() {
  const t = useT();
  const { user, refreshUser } = useAuth();
  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => account.twoFactorStatus(signal), []),
  );
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const changed = () => {
    reload(true);
    void refreshUser();
  };

  if (loading && !data) {
    return (
      <Card>
        <Loading />
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <ErrorState message={error ?? t('errors.generic')} onRetry={reload} />
      </Card>
    );
  }

  return (
    <Card>
      <Heading level={2}>{t('twoFactor.title')}</Heading>
      {user?.isModerator && !data.enabled ? (
        <Text style={{ fontWeight: '700', marginBottom: spacing.sm }}>
          {t('twoFactor.moderatorRequired')}
        </Text>
      ) : null}

      {recoveryCodes ? (
        <RecoveryCodes codes={recoveryCodes} onDone={() => setRecoveryCodes(null)} />
      ) : data.enabled ? (
        <DisableTwoFactor recoveryCodesLeft={data.recoveryCodesLeft} onDisabled={changed} />
      ) : (
        <EnableTwoFactor
          onEnabled={(codes) => {
            setRecoveryCodes(codes);
            changed();
          }}
        />
      )}
    </Card>
  );
}

function EnableTwoFactor({ onEnabled }: { onEnabled: (recoveryCodes: string[]) => void }) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = () => {
    setBusy(true);
    setError(null);
    account
      .twoFactorSetup()
      .then(setSetup)
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  const verify = () => {
    if (!code.trim()) {
      setError(t('twoFactor.enterCode'));
      return;
    }
    setBusy(true);
    setError(null);
    account
      .twoFactorEnable(code.trim())
      .then((result) => onEnabled(result.recoveryCodes))
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  if (!setup) {
    return (
      <>
        <Muted>{t('twoFactor.intro')}</Muted>
        <View style={{ height: spacing.md }} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label={t('twoFactor.turnOn')} onPress={start} busy={busy} />
      </>
    );
  }

  return (
    <>
      <Text style={styles.step}>{t('twoFactor.step1')}</Text>
      {/* On a phone the authenticator app is usually on the same device, so a link that
          opens it beats a QR code nobody can scan from their own screen. */}
      {Platform.OS !== 'web' ? (
        <Button
          label={t('twoFactor.openApp')}
          variant="secondary"
          onPress={() =>
            void Linking.openURL(setup.authenticatorUri).catch(() => setError(t('twoFactor.noApp')))
          }
        />
      ) : null}
      <Muted>{t('twoFactor.orTypeKey')}</Muted>
      <Text style={styles.key} selectable>
        {setup.sharedKey}
      </Text>

      <Text style={styles.step}>{t('twoFactor.step2')}</Text>
      <Field
        label={t('twoFactor.code')}
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={10}
        error={error}
        onSubmitEditing={verify}
        returnKeyType="go"
      />
      <Button label={t('twoFactor.verifyAndTurnOn')} onPress={verify} busy={busy} />
    </>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  return (
    <>
      <Text style={styles.success}>{t('twoFactor.enabled')}</Text>
      <Muted>{t('twoFactor.recoveryIntro')}</Muted>
      <View style={styles.codes}>
        {codes.map((code) => (
          <Text key={code} style={styles.code} selectable>
            {code}
          </Text>
        ))}
      </View>
      <Button label={t('twoFactor.savedCodes')} onPress={onDone} />
    </>
  );
}

function DisableTwoFactor({
  recoveryCodesLeft,
  onDisabled,
}: {
  recoveryCodesLeft: number;
  onDisabled: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!password) {
      setError(t('security.enterCurrent'));
      return;
    }
    setBusy(true);
    setError(null);
    account
      .twoFactorDisable(password)
      .then(() => {
        setPassword('');
        toast.show(t('twoFactor.disabled'), 'info');
        onDisabled();
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <>
      <Text style={styles.success}>{t('twoFactor.isOn')}</Text>
      <Muted>{t('twoFactor.codesLeft', { count: recoveryCodesLeft })}</Muted>
      <View style={{ height: spacing.md }} />
      <Field
        label={t('security.currentPassword')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        error={error}
      />
      <Button label={t('twoFactor.turnOff')} variant="danger" onPress={submit} busy={busy} />
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    step: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
      marginTop: spacing.md,
      marginBottom: spacing.sm,
    },
    key: {
      color: colors.text,
      fontSize: fontSize.md,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
      letterSpacing: 1,
      backgroundColor: colors.surface2,
      borderRadius: radius.md,
      padding: spacing.md,
      marginVertical: spacing.sm,
    },
    codes: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginVertical: spacing.md,
    },
    code: {
      color: colors.text,
      fontSize: fontSize.sm,
      fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
      backgroundColor: colors.surface2,
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    success: {
      color: colors.success,
      fontSize: fontSize.base,
      fontWeight: '700',
      marginBottom: spacing.xs,
    },
    error: {
      color: colors.danger,
      fontSize: fontSize.sm,
      marginBottom: spacing.md,
    },
  });
