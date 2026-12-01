import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { account } from '../../api/endpoints';
import { useAuth } from '../../auth/auth-context';
import { RequireAuth } from '../../components/require-auth';
import { useToast } from '../../components/toast';
import { Button, Card, Field, Heading, Muted, Screen } from '../../components/ui';
import { messageOf } from '../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useThemedStyles } from '../../theme/theme-context';

/** Must match AccountController.DeleteConfirmationPhrase. */
const CONFIRMATION = 'DELETE';

export default function DeleteAccountScreen() {
  return (
    <RequireAuth message="Sign in to manage your account.">
      <DeleteAccount />
    </RequireAuth>
  );
}

/**
 * Both app stores require this to be reachable from inside the app, and require it to say
 * plainly what happens. It does - including the part users are most likely to be surprised
 * by, which is that work other people built on does not disappear with them.
 */
function DeleteAccount() {
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const { endSession } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (confirmation.trim() !== CONFIRMATION) {
      setError(`Type ${CONFIRMATION} to confirm.`);
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setBusy(true);
    setError(null);
    account
      .deleteMe(password, confirmation.trim())
      .then(async () => {
        await endSession();
        toast.show('Your account has been deleted.', 'info');
        router.dismissAll();
        router.replace('/(tabs)');
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card style={styles.warningCard}>
        <Heading level={2}>Delete your account</Heading>
        <Text style={styles.warning}>This cannot be undone.</Text>
      </Card>

      <Card>
        <Heading level={3}>What gets deleted</Heading>
        <Bullet styles={styles}>Your email address, display name and bio.</Bullet>
        <Bullet styles={styles}>Your password — the account can never be signed into again.</Bullet>
        <Bullet styles={styles}>Every project only you ever touched, and the files in it.</Bullet>

        <View style={{ height: spacing.lg }} />

        <Heading level={3}>What stays</Heading>
        <Bullet styles={styles}>
          Projects other people collaborated on, forked, or added files or comments to.
        </Bullet>
        <Bullet styles={styles}>
          Your comments and uploads on those projects, shown as “Deleted user”.
        </Bullet>
        <Muted>
          This is so the people who built on your work don&apos;t lose theirs. Nothing left behind
          is linked to you or your email.
        </Muted>
      </Card>

      <Card>
        <Field
          label="Your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
        />

        <Field
          label={`Type ${CONFIRMATION} to confirm`}
          value={confirmation}
          onChangeText={setConfirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          error={error}
        />

        <Button
          label="Delete my account permanently"
          variant="danger"
          busy={busy}
          onPress={submit}
        />
        <View style={{ height: spacing.sm }} />
        <Button label="Keep my account" variant="ghost" onPress={() => router.back()} />
      </Card>
    </Screen>
  );
}

function Bullet({
  children,
  styles,
}: {
  children: React.ReactNode;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletDot}>•</Text>
      <Text style={styles.bulletText}>{children}</Text>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    warningCard: {
      borderColor: colors.danger,
      backgroundColor: colors.dangerSoft,
    },
    warning: {
      color: colors.danger,
      fontSize: fontSize.base,
      fontWeight: '700',
    },
    bulletRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },
    bulletDot: {
      color: colors.textFaint,
      fontSize: fontSize.base,
    },
    bulletText: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.sm,
      lineHeight: 20,
    },
  });
