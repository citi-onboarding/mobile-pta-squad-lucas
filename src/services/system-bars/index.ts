import * as NavigationBar from "expo-navigation-bar";
import { Platform } from "react-native";

import type { Theme } from "@/styles/tokens";

/**
 * Colors the Android system buttons (back, home, recents) for the screen
 * behind them: dark buttons over the light theme, light ones over the dark
 * theme. A device API, so it lives at the boundary; elsewhere it does nothing.
 *
 * With the `expo-navigation-bar` plugin's `enforceContrast: false` (app.json,
 * a native build), the bar is fully transparent and the app's own tab bar
 * shows behind the buttons. Without it (Expo Go), Android keeps a translucent
 * scrim that follows the same light or dark style.
 */
export function setSystemButtons(theme: Theme): void {
  if (Platform.OS !== "android") return;
  try {
    NavigationBar.setStyle(theme === "dark" ? "light" : "dark");
  } catch {
    // A device that refuses keeps its default buttons.
  }
}
