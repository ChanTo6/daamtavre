import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../auth/auth-context';
import { ToastProvider } from '../components/toast';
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
    </SafeAreaProvider>
  );
}

// Wrapped so Sentry captures render crashes in the tree below. Without a DSN this is an
// identity wrapper, so it changes nothing in development.
export default wrapRoot(RootLayout);

/** Split out so it sits inside ThemeProvider and can read the active palette. */
function ThemedStack() {
  const { theme, colors } = useTheme();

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
        <Stack.Screen name="login" options={{ title: 'Sign in' }} />
        <Stack.Screen name="register" options={{ title: 'Create account' }} />
        <Stack.Screen name="forgot-password" options={{ title: 'Reset password' }} />
        <Stack.Screen name="reset-password" options={{ title: 'New password' }} />
        <Stack.Screen name="search" options={{ title: 'Search' }} />
        <Stack.Screen name="account/delete" options={{ title: 'Delete account' }} />
        <Stack.Screen name="account/blocked" options={{ title: 'Blocked people' }} />
        <Stack.Screen name="collaboration" options={{ title: 'Collaboration' }} />
        <Stack.Screen name="project/[id]/index" options={{ title: 'Project' }} />
        <Stack.Screen name="project/create" options={{ title: 'New project' }} />
        <Stack.Screen name="project/[id]/edit" options={{ title: 'Edit project' }} />
        <Stack.Screen name="project/[id]/fork" options={{ title: 'Fork project' }} />
        <Stack.Screen name="project/[id]/requests" options={{ title: 'Collaboration requests' }} />
        <Stack.Screen name="profile/[userId]" options={{ title: 'Profile' }} />
        <Stack.Screen name="profile/edit" options={{ title: 'Edit profile' }} />
      </Stack>
    </>
  );
}
