import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { account } from '../../api/endpoints';
import { useAuth } from '../../auth/auth-context';
import { RequireAuth } from '../../components/require-auth';
import { useToast } from '../../components/toast';
import { Button, Card, Field, Heading, Muted, Screen } from '../../components/ui';
import { messageOf } from '../../hooks/use-async';
import { useT } from '../../i18n/i18n-context';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useThemedStyles } from '../../theme/theme-context';

/** Must match AccountController.DeleteConfirmationPhrase. */
const CONFIRMATION = 'DELETE';

export default function DeleteAccountScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('security.signInRequired')}>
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
  const t = useT();
  const { endSession } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (confirmation.trim() !== CONFIRMATION) {
      setError(t('delete.typeToConfirm', { word: CONFIRMATION }));
      return;
    }
    if (!password) {
      setError(t('security.enterCurrent'));
      return;
    }

    setBusy(true);
    setError(null);
    account
      .deleteMe(password, confirmation.trim())
      .then(async () => {
        await endSession();
        toast.show(t('delete.done'), 'info');
        router.dismissAll();
        router.replace('/(tabs)');
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card style={styles.warningCard}>
        <Heading level={2}>{t('delete.title')}</Heading>
        <Text style={styles.warning}>{t('delete.cannotUndo')}</Text>
      </Card>

      <Card>
        <Heading level={3}>{t('delete.whatGoes')}</Heading>
        <Bullet styles={styles}>{t('delete.goes1')}</Bullet>
        <Bullet styles={styles}>{t('delete.goes2')}</Bullet>
        <Bullet styles={styles}>{t('delete.goes3')}</Bullet>

        <View style={{ height: spacing.lg }} />

        <Heading level={3}>{t('delete.whatStays')}</Heading>
        <Bullet styles={styles}>{t('delete.stays1')}</Bullet>
        <Bullet styles={styles}>{t('delete.stays2')}</Bullet>
        <Muted>{t('delete.staysWhy')}</Muted>
      </Card>

      <Card>
        <Field
          label={t('security.currentPassword')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
        />

        <Field
          label={t('delete.typeToConfirm', { word: CONFIRMATION })}
          value={confirmation}
          onChangeText={setConfirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          error={error}
        />

        <Button label={t('delete.submit')} variant="danger" busy={busy} onPress={submit} />
        <View style={{ height: spacing.sm }} />
        <Button label={t('delete.keep')} variant="ghost" onPress={() => router.back()} />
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
