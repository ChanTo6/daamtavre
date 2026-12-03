import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../auth/auth-context';
import { ToastProvider } from '../components/toast';
import { I18nProvider, useT } from '../i18n/i18n-context';
import { initMonitoring, wrapRoot } from '../monitoring/sentry';
import { NotificationsProvider } from '../notifications/notifications-context';
import { RealtimeProvider } from '../realtime/realtime-context';
import { ThemeProvider, useTheme } from '../theme/theme-context';

// Runs once as the entry module loads, before anything renders. No-op without a DSN.
initMonitoring();

export const unstable_settings = {
  anchor: '(tabs)',
};

/**
 * expo-router renders this instead of unmounting the whole tree when a screen throws
 * during render. Without it a release build shows a blank white screen with no way back -
 * the dev-only red box does not ship.
 */
export { AppErrorBoundary as ErrorBoundary } from '../components/error-boundary';

function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <ThemeProvider>
          <AuthProvider>
            <NotificationsProvider>
              <RealtimeProvider>
                <ToastProvider>
                  <ThemedStack />
                </ToastProvider>
              </RealtimeProvider>
            </NotificationsProvider>
          </AuthProvider>
        </ThemeProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

// Wrapped so Sentry captures render crashes in the tree below. Without a DSN this is an
// identity wrapper, so it changes nothing in development.
export default wrapRoot(RootLayout);

/** Split out so it sits inside ThemeProvider and can read the active palette. */
function ThemedStack() {
  const { theme, colors } = useTheme();
  const t = useT();

  return (
    <>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: t('screens.login') }} />
        <Stack.Screen name="register" options={{ title: t('screens.register') }} />
        <Stack.Screen name="forgot-password" options={{ title: t('screens.forgotPassword') }} />
        <Stack.Screen name="reset-password" options={{ title: t('screens.resetPassword') }} />
        <Stack.Screen name="search" options={{ title: t('screens.search') }} />
        <Stack.Screen name="account/delete" options={{ title: t('screens.deleteAccount') }} />
        <Stack.Screen name="account/blocked" options={{ title: t('screens.blocked') }} />
        <Stack.Screen name="collaboration" options={{ title: t('screens.collaboration') }} />
        <Stack.Screen name="project/[id]/index" options={{ title: t('screens.project') }} />
        <Stack.Screen name="project/create" options={{ title: t('screens.createProject') }} />
        <Stack.Screen name="project/[id]/edit" options={{ title: t('screens.editProject') }} />
        <Stack.Screen name="project/[id]/fork" options={{ title: t('screens.forkProject') }} />
        <Stack.Screen name="project/[id]/requests" options={{ title: t('screens.requests') }} />
        <Stack.Screen name="profile/[userId]" options={{ title: t('screens.profile') }} />
        <Stack.Screen name="profile/edit" options={{ title: t('screens.editProfile') }} />
        <Stack.Screen name="account/security" options={{ title: t('screens.security') }} />
        <Stack.Screen name="confirm-email" options={{ title: t('screens.confirmEmail') }} />
        <Stack.Screen name="moderation" options={{ title: t('screens.moderation') }} />
      </Stack>
    </>
  );
}
