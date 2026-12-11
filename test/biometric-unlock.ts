import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * The device's "Desbloqueio por digital" choice, read and written through the
 * storage boundary (the in-memory AsyncStorage of `test/setup.ts`), the way the
 * theme tests reach their preference: the tests never touch the module that
 * the app uses for it.
 */
const KEY = "preferences:biometric-unlock";

export const unlockChoice = {
  /** What the owner did on an earlier visit. */
  async set(on: boolean) {
    await AsyncStorage.setItem(KEY, on ? "on" : "off");
  },
  async isOn() {
    return (await AsyncStorage.getItem(KEY)) === "on";
  },
};
