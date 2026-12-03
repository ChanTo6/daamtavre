import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { account } from '../api/endpoints';
import { useAuth } from '../auth/auth-context';
import { messageOf } from '../hooks/use-async';
import { useT } from '../i18n/i18n-context';
import { fontSize, spacing, type Palette } from '../theme/theme';
import { useThemedStyles } from '../theme/theme-context';
import { useToast } from './toast';
import { Button, Card } from './ui';

/**
 * Shown until the account's email is confirmed. Browsing works without it, but creating,
 * uploading, commenting and rating don't, so the reason has to be visible up front rather
 * than only as an error after someone has filled in a form.
 */
export function EmailConfirmationBanner() {
  const styles = useThemedStyles(createStyles);
  const t = useT();
  const toast = useToast();
  const { user, refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);

  if (!user || user.emailConfirmed) return null;

  const resend = () => {
    setBusy(true);
    account
      .resendConfirmation()
      .then(() => toast.show(t('emailConfirm.resent', { email: user.email }), 'success'))
      .catch((caught) => toast.show(messageOf(caught), 'error'))
      .finally(() => setBusy(false));
  };

  const recheck = () => {
    setChecking(true);
    void refreshUser().finally(() => setChecking(false));
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.title}>{t('emailConfirm.bannerTitle')}</Text>
      <Text style={styles.body}>{t('emailConfirm.bannerBody', { email: user.email })}</Text>
      <Button label={t('emailConfirm.resend')} variant="secondary" busy={busy} onPress={resend} />
      <Button
        label={t('emailConfirm.iConfirmed')}
        variant="ghost"
        busy={checking}
        onPress={recheck}
      />
    </Card>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    title: {
      color: colors.text,
      fontSize: fontSize.base,
      fontWeight: '700',
      marginBottom: spacing.xs,
    },
    body: {
      color: colors.text,
      fontSize: fontSize.sm,
      lineHeight: 20,
      marginBottom: spacing.md,
    },
  });
