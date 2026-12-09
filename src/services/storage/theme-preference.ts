import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Theme } from "@/styles/tokens";

// A device preference, not session data: it stays after signing out (the
// offline cache lives under its own prefix and is cleared on its own).
const KEY = "preferences:theme";

export const themePreference = {
  /** The theme chosen on this device, or `null` when none was chosen. */
  async read(): Promise<Theme | null> {
    const value = await AsyncStorage.getItem(KEY).catch(() => null);
    return value === "dark" || value === "light" ? value : null;
  },

  /** Remembers the choice; a failure only means it is not remembered. */
  async write(theme: Theme): Promise<void> {
    await AsyncStorage.setItem(KEY, theme).catch(() => undefined);
  },
};
