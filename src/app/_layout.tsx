import { Tabs } from "expo-router";

import { AppProviders } from "@/providers";
import { AppFrame, tabCrossFade } from "@/shared/components";

import "@/styles/global.css";

// The routing layer declares navigation and nothing else (rule R1).
// Providers, fonts and the splash screen live in @/providers/app-providers.
//
// The tabs live in a tab navigator inside one frame (header and tab bar),
// mounted once: changing tab cross-fades only the content on the sheet. The
// navigator's own bar is hidden, and "back" returns to the first tab, Início.
export default function RootLayout() {
  return (
    <AppProviders>
      <AppFrame>
        <Tabs
          tabBar={() => null}
          backBehavior="firstRoute"
          screenOptions={{ headerShown: false, ...tabCrossFade }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="churn-risk" />
        </Tabs>
      </AppFrame>
    </AppProviders>
  );
}
