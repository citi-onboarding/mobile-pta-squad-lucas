import AsyncStorage from "@react-native-async-storage/async-storage";

// A device preference, like the theme: it stays after signing out. It only
// says whether a stored session asks for the fingerprint; it holds no secret.
const KEY = "preferences:biometric-unlock";

export const biometricPreference = {
  /** Whether the fingerprint unlock was turned on; off until it is. */
  async read(): Promise<boolean> {
    const value = await AsyncStorage.getItem(KEY).catch(() => null);
    return value === "on";
  },

  /** Remembers the choice; a failure only means it is not remembered. */
  async write(enabled: boolean): Promise<void> {
    await AsyncStorage.setItem(KEY, enabled ? "on" : "off").catch(
      () => undefined,
    );
  },
};
