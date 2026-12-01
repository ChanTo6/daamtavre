import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth/auth-context';
import { messageOf } from '../hooks/use-async';
import { Brand } from '../components/brand';
import { Button, Card, Field, Heading, Screen } from '../components/ui';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

export default function LoginScreen() {
  const styles = useThemedStyles(createStyles);
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await login(email.trim(), password);
      // dismissAll first: arriving here from a deep "sign in required" screen would
      // otherwise leave the login page on the stack, reachable with the back gesture.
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
        <Brand tagline="Finish someone's track. Or start one worth finishing." />
        <Card>
          <Heading>Welcome back</Heading>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="you@example.com"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            onSubmitEditing={submit}
            returnKeyType="go"
            error={error}
          />
          <Button label="Sign in" onPress={submit} busy={submitting} />
          <Link href="/forgot-password" style={styles.link}>
            <Text style={styles.linkText}>Forgot your password?</Text>
          </Link>
          <Link href="/register" style={styles.link}>
            <Text style={styles.linkText}>No account yet? Create one</Text>
          </Link>
        </Card>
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
  });
