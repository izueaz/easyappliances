/** Root layout: wire the shared logic, load the brand font, provide the sign-in session, then show the screens. */
import '../lib/core-setup';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AuthProvider } from '../data/auth';
import { CustomerProvider } from '../data/customer';
import { useNotificationTaps } from '../lib/local-notify';
import { colors } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  useEffect(() => { if (fontsLoaded || fontError) void SplashScreen.hideAsync(); }, [fontsLoaded, fontError]);
  if (!fontsLoaded && !fontError) return null;
  return (
    <AuthProvider>
      <CustomerProvider>
        <StatusBar style="dark" />
        <NotificationTaps />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
      </CustomerProvider>
    </AuthProvider>
  );
}

/** Rendered next to the navigator so a tapped notification can open its screen (cold start included). */
function NotificationTaps() { useNotificationTaps(); return null; }
