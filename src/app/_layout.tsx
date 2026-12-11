import { Tabs } from "expo-router";
import Head from "expo-router/head";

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
      {/* The page's name on the web (WCAG 2.4.2); ignored on the phone. */}
      <Head>
        <title>DistriLux</title>
      </Head>
      <AppFrame>
        <Tabs
          tabBar={() => null}
          backBehavior="firstRoute"
          screenOptions={{ headerShown: false, ...tabCrossFade }}
        >
          {/* Mounted with the app: it holds the session owner, so a link
              into another tab meets the lock screen instead of skipping it. */}
          <Tabs.Screen name="index" options={{ lazy: false }} />
          <Tabs.Screen name="churn-risk" />
          {/* Mounted with the app, so that the tab's badge is ready after
              signing in without visiting it. */}
          <Tabs.Screen name="alerts" options={{ lazy: false }} />
        </Tabs>
      </AppFrame>
    </AppProviders>
  );
}
