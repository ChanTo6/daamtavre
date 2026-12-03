import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth/auth-context';
import { messageOf } from '../hooks/use-async';
import { Brand } from '../components/brand';
import { LanguagePicker } from '../components/language-picker';
import { Button, Card, Field, Heading, Muted, Screen } from '../components/ui';
import { useT } from '../i18n/i18n-context';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

function goHome() {
  // dismissAll first: arriving here from a deep "sign in required" screen would otherwise
  // leave the login page on the stack, reachable with the back gesture.
  router.dismissAll();
  router.replace('/(tabs)');
}

export default function LoginScreen() {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [twoFactorToken, setTwoFactorToken] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError(t('login.missingFields'));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await login(email.trim(), password);
      if (result.status === 'needs-2fa') {
        setTwoFactorToken(result.twoFactorToken);
        setPassword('');
        return;
      }
      goHome();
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
        <Brand tagline={t('brand.tagline')} />
        {twoFactorToken ? (
          <TwoFactorStep
            twoFactorToken={twoFactorToken}
            onRestart={() => setTwoFactorToken(null)}
          />
        ) : (
          <Card>
            <Heading>{t('login.title')}</Heading>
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
              autoComplete="current-password"
              textContentType="password"
              onSubmitEditing={submit}
              returnKeyType="go"
              error={error}
            />
            <Button label={t('login.submit')} onPress={submit} busy={submitting} />
            <Link href="/forgot-password" style={styles.link}>
              <Text style={styles.linkText}>{t('login.forgot')}</Text>
            </Link>
            <Link href="/register" style={styles.link}>
              <Text style={styles.linkText}>{t('login.noAccount')}</Text>
            </Link>
          </Card>
        )}
        <LanguagePicker />
      </Screen>
    </KeyboardAvoidingView>
  );
}

/**
 * The password was right; the account also wants a code from the authenticator app, or one
 * of the recovery codes for when the phone is lost.
 */
function TwoFactorStep({
  twoFactorToken,
  onRestart,
}: {
  twoFactorToken: string;
  onRestart: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const { completeTwoFactor } = useAuth();
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const value = code.trim();
    if (!value) {
      setError(useRecovery ? t('twoFactor.enterRecovery') : t('twoFactor.enterCode'));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await completeTwoFactor(
        twoFactorToken,
        useRecovery ? { recoveryCode: value } : { code: value },
      );
      goHome();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <Heading>{t('twoFactor.loginTitle')}</Heading>
      <Muted>{useRecovery ? t('twoFactor.loginRecoveryBody') : t('twoFactor.loginBody')}</Muted>
      <Field
        label={useRecovery ? t('twoFactor.recoveryCode') : t('twoFactor.code')}
        value={code}
        onChangeText={setCode}
        autoCapitalize={useRecovery ? 'characters' : 'none'}
        autoCorrect={false}
        keyboardType={useRecovery ? 'default' : 'number-pad'}
        textContentType="oneTimeCode"
        autoComplete={useRecovery ? 'off' : 'one-time-code'}
        maxLength={useRecovery ? 20 : 10}
        autoFocus
        onSubmitEditing={submit}
        returnKeyType="go"
        error={error}
      />
      <Button label={t('twoFactor.verify')} onPress={submit} busy={busy} />
      <Button
        label={useRecovery ? t('twoFactor.useAppCode') : t('twoFactor.useRecovery')}
        variant="ghost"
        onPress={() => {
          setUseRecovery((current) => !current);
          setCode('');
          setError(null);
        }}
      />
      <Text style={styles.linkText} onPress={onRestart} accessibilityRole="link">
        {t('twoFactor.startOver')}
      </Text>
    </Card>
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
      textAlign: 'center',
      marginTop: spacing.md,
    },
  });
