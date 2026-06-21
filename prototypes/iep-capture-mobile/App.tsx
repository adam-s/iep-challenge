import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from "@expo-google-fonts/geist";
import {
  GeistMono_500Medium,
  GeistMono_600SemiBold,
} from "@expo-google-fonts/geist-mono";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import * as Network from "expo-network";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useFlushOfflineQueue } from "./src/api/endpoints";
import { ThemeProvider } from "./src/design/theme";
import { colors } from "./src/design/tokens";
import { drainQueue } from "./src/lib/offline-queue";
import { RootNavigator } from "./src/navigation/RootNavigator";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      // Allow read cache to survive cold starts via PersistQueryClientProvider.
      // Without an explicit gcTime past the persister's maxAge, persisted
      // entries get garbage-collected before they can hydrate.
      gcTime: 1000 * 60 * 60 * 24, // 24h
    },
  },
});

const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: "iep.queryCache.v1",
  throttleTime: 1000,
});

// Drain the offline interaction queue when connectivity flips back on.
// Lives at the App boundary so it survives any screen unmount.
function OfflineSync() {
  const flush = useFlushOfflineQueue();
  useEffect(() => {
    void flush();
    const sub = Network.addNetworkStateListener((state) => {
      if (state.isConnected && state.isInternetReachable !== false) {
        void flush();
      }
    });
    return () => sub.remove();
  }, [flush]);
  return null;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_500Medium,
    GeistMono_600SemiBold,
  });

  if (!fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: 1000 * 60 * 60 * 24, // 24h
          buster: "v1",
        }}
        onSuccess={() => {
          // Once the read cache rehydrates from disk, drain any saves that
          // were queued while the app was closed.
          void drainQueue();
        }}
      >
        <ThemeProvider>
          <NavigationContainer>
            <StatusBar style="dark" />
            <OfflineSync />
            <RootNavigator />
          </NavigationContainer>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
