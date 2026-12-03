import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { profiles } from '../../api/endpoints';
import type { ProfileDto } from '../../api/types';
import { useAuth } from '../../auth/auth-context';
import { RequireAuth } from '../../components/require-auth';
import { useToast } from '../../components/toast';
import { Button, Card, ErrorState, Field, Heading, Loading, Screen } from '../../components/ui';
import { messageOf, useAsync } from '../../hooks/use-async';
import { fontSize, spacing, type Palette } from '../../theme/theme';
import { useThemedStyles } from '../../theme/theme-context';
import { useT } from '../../i18n/i18n-context';

export default function EditProfileScreen() {
  const t = useT();
  return (
    <RequireAuth message={t('editProfile.signInRequired')}>
      <EditProfile />
    </RequireAuth>
  );
}

function EditProfile() {
  const t = useT();
  const { data, loading, error, reload } = useAsync(
    useCallback((signal: AbortSignal) => profiles.me(signal), []),
  );

  if (loading && !data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <ErrorState message={error ?? t('errors.generic')} onRetry={reload} />
      </Screen>
    );
  }

  // The form initializes its fields straight from props, so it only mounts once the
  // profile has loaded - no effect copying fetched data into form state.
  return <EditProfileForm profile={data} />;
}

function EditProfileForm({ profile }: { profile: ProfileDto }) {
  const t = useT();
  const styles = useThemedStyles(createStyles);
  const toast = useToast();
  const { setDisplayName: setCachedDisplayName } = useAuth();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = () => {
    if (!displayName.trim()) {
      setError(t('register.missingName'));
      return;
    }

    setBusy(true);
    setError(null);
    profiles
      .update(displayName.trim(), bio.trim() || null)
      .then(() => {
        // The JWT still carries the old displayName claim until it expires, so update the
        // cached user here rather than waiting for a re-login to refresh it.
        setCachedDisplayName(displayName.trim());
        toast.show(t('editProfile.saved'), 'success');
        router.back();
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setBusy(false));
  };

  return (
    <Screen scroll>
      <Card>
        <Heading>{t('screens.editProfile')}</Heading>

        <Field
          label={`${t('register.displayName')} *`}
          value={displayName}
          onChangeText={setDisplayName}
          maxLength={100}
        />

        <Field
          label={t('editProfile.bio')}
          value={bio}
          onChangeText={setBio}
          maxLength={1000}
          multiline
          placeholder={t('editProfile.bioPlaceholder')}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button label={t('common.save')} onPress={submit} busy={busy} />
      </Card>
    </Screen>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    error: {
      color: colors.danger,
      fontSize: fontSize.sm,
      marginBottom: spacing.md,
    },
  });
