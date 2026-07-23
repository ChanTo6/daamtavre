import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../auth/auth-context';
import { ToastProvider } from '../components/toast';
import { RealtimeProvider } from '../realtime/realtime-context';
import { colors } from '../theme/theme';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RealtimeProvider>
          <ToastProvider>
            <StatusBar style="light" />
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
              <Stack.Screen name="project/[id]" options={{ title: 'Project' }} />
              <Stack.Screen name="project/create" options={{ title: 'New project' }} />
              <Stack.Screen name="project/[id]/fork" options={{ title: 'Fork project' }} />
              <Stack.Screen name="project/[id]/requests" options={{ title: 'Collaboration requests' }} />
              <Stack.Screen name="profile/[userId]" options={{ title: 'Profile' }} />
              <Stack.Screen name="profile/edit" options={{ title: 'Edit profile' }} />
            </Stack>
          </ToastProvider>
        </RealtimeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
