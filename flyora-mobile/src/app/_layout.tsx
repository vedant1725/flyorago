import React, { useEffect, useRef } from 'react';
import { AppState, Text, TextInput } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as Updates from 'expo-updates';
import { AuthProvider } from '../context/AuthContext';
import { CurrencyProvider } from '../context/CurrencyContext';
import { AlertProvider } from '../components/AppAlertModal';
import { GlobalTopToast } from '../components/TopToast';
import { OfflineOverlay } from '../components/OfflineOverlay';

// Cap system font scaling globally so layouts never overflow or clip on any device
(Text as any).defaultProps = { ...((Text as any).defaultProps || {}), maxFontSizeMultiplier: 1.2 };
(TextInput as any).defaultProps = { ...((TextInput as any).defaultProps || {}), maxFontSizeMultiplier: 1.2 };

// Hide default native splash immediately so our in-app rich custom SplashView displays without blank delay
SplashScreen.hideAsync().catch(() => {});

export default function RootLayout() {
  const isCheckingUpdate = useRef(false);

  useEffect(() => {
    const checkAndFetchOtaUpdate = async (reloadImmediately: boolean) => {
      if (__DEV__ || !Updates.isEnabled || isCheckingUpdate.current) return;
      isCheckingUpdate.current = true;
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          const result = await Updates.fetchUpdateAsync();
          if (result.isNew && reloadImmediately) {
            await Updates.reloadAsync();
          }
        }
      } catch {
        // Silent fallback when offline or update server unreachable
      } finally {
        isCheckingUpdate.current = false;
      }
    };

    // On cold launch, silently download & apply latest OTA update right away
    checkAndFetchOtaUpdate(true);

    // When returning from background, silently stage update for next restart without interrupting user
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkAndFetchOtaUpdate(false);
      }
    });

    return () => sub.remove();
  }, []);

  return (
    <AlertProvider>
      <CurrencyProvider>
        <AuthProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
          </Stack>
          <GlobalTopToast />
          <OfflineOverlay />
        </AuthProvider>
      </CurrencyProvider>
    </AlertProvider>
  );
}
