import { Stack } from "expo-router";

import { AppProviders } from "@/providers";
import { colors, fontFamily } from "@/styles/tokens";

import "@/styles/global.css";

// The routing layer declares navigation and nothing else (rule R1).
// Providers, fonts and the splash screen live in @/providers/app-providers.
export default function RootLayout() {
  return (
    <AppProviders>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.brand.DEFAULT,
          headerTitleStyle: {
            color: colors.ink.DEFAULT,
            fontFamily: fontFamily.semibold[0],
          },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="churn-risk"
          options={{ title: "Clientes em risco" }}
        />
      </Stack>
    </AppProviders>
  );
}
