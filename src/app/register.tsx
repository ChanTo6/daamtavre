import { Link, router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth/auth-context';
import { messageOf } from '../hooks/use-async';
import { Brand } from '../components/brand';
import { Button, Card, Field, Heading, Screen } from '../components/ui';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';

export default function RegisterScreen() {
  const styles = useThemedStyles(createStyles);
  const { register } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    // Mirrors the server's RegisterRequest annotations so an obvious mistake doesn't cost
    // a round trip; the server remains the authority either way.
    if (!displayName.trim()) {
      setError('Choose a display name.');
      return;
    }
    if (!email.trim()) {
      setError('Enter your email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await register(email.trim(), password, displayName.trim());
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
          <Heading>Create your account</Heading>
          <Field
            label="Display name"
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={100}
            placeholder="How other musicians will see you"
          />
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
            autoComplete="new-password"
            textContentType="newPassword"
            hint="At least 8 characters."
            error={error}
            onSubmitEditing={submit}
            returnKeyType="go"
          />
          <Button label="Create account" onPress={submit} busy={submitting} />
          <Link href="/login" style={styles.link}>
            <Text style={styles.linkText}>Already have an account? Sign in</Text>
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
