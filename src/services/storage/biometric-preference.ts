import AsyncStorage from "@react-native-async-storage/async-storage";

// A device preference, like the theme: it stays after signing out. It only
// says whether a stored session asks for the fingerprint; it holds no secret.
const KEY = "preferences:biometric-unlock";

// The last choice read or saved, for the moments that cannot wait for the
// storage (the app leaving the foreground). Off until it is known.
let known = false;

export const biometricPreference = {
  /** Whether the fingerprint unlock was turned on; off until it is. */
  async read(): Promise<boolean> {
    const value = await AsyncStorage.getItem(KEY).catch(() => null);
    known = value === "on";
    return known;
  },

  /** The last choice read or saved, without waiting for the storage. */
  isOnNow(): boolean {
    return known;
  },

  /** Remembers the choice; rejects when the device storage refuses it. */
  async write(enabled: boolean): Promise<void> {
    await AsyncStorage.setItem(KEY, enabled ? "on" : "off");
    known = enabled;
  },
};
