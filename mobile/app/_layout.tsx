import '../global.css';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Notifications from 'expo-notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useAuth } from '@/store/auth';
import { setUnauthorizedHandler } from '@/services/api';
import { Mascot } from '@/components/Mascot';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15_000, refetchOnWindowFocus: false } },
});

function AuthGate() {
  const { user, ready, bootstrap, logout } = useAuth();
  const segments = useSegments() as string[];
  const router = useRouter();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.clear();
      logout();
    });
    bootstrap();
  }, [bootstrap, logout]);

  useEffect(() => {
    if (!ready) return;
    const group = segments[0];
    const inAuth = group === '(auth)';
    const inOnboarding = group === 'onboarding';
    if (!user) {
      if (!inAuth) router.replace('/(auth)/login');
    } else if (!user.onboardingCompleted && !inOnboarding) {
      router.replace('/onboarding');
    } else if (user.onboardingCompleted && (inAuth || inOnboarding) && !(inOnboarding && segments[1] === 'edit')) {
      router.replace('/(tabs)');
    }
  }, [user, ready, segments, router]);

  // Tapping a notification opens the matching screen.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((resp) => {
      const screen = resp.notification.request.content.data?.screen as string | undefined;
      const map: Record<string, string> = { home: '/(tabs)', transactions: '/(tabs)/transactions', budgets: '/(tabs)/budgets', goals: '/goals', add: '/transaction/new' };
      if (screen && map[screen] && useAuth.getState().user) router.push(map[screen] as any);
    });
    return () => sub.remove();
  }, [router]);

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <Mascot size={110} mood="happy" />
      </View>
    );
  }
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: '#F7F8FA' } }}>
      <Stack.Screen name="transaction/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="transaction/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded]);
  if (!loaded) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <AuthGate />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
