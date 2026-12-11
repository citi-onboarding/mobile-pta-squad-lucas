import AsyncStorage from "@react-native-async-storage/async-storage";

import { biometricPreference } from "../biometric-preference";

const KEY = "preferences:biometric-unlock";

describe("biometricPreference", () => {
  it("reports a write that the device storage refuses", async () => {
    jest
      .spyOn(AsyncStorage, "setItem")
      .mockRejectedValueOnce(new Error("No space left on device"));

    await expect(biometricPreference.write(true)).rejects.toThrow(
      "No space left on device",
    );
    expect(await AsyncStorage.getItem(KEY)).toBeNull();
  });

  it("knows the saved choice at once, without reading the storage", async () => {
    await biometricPreference.write(true);
    expect(biometricPreference.isOnNow()).toBe(true);

    await biometricPreference.write(false);
    expect(biometricPreference.isOnNow()).toBe(false);
  });

  it("keeps the previous choice in memory when a write fails", async () => {
    await biometricPreference.write(true);
    jest
      .spyOn(AsyncStorage, "setItem")
      .mockRejectedValueOnce(new Error("No space left on device"));

    await expect(biometricPreference.write(false)).rejects.toThrow();
    expect(biometricPreference.isOnNow()).toBe(true);
  });

  it("learns the choice from a read", async () => {
    await AsyncStorage.setItem(KEY, "on");

    expect(await biometricPreference.read()).toBe(true);
    expect(biometricPreference.isOnNow()).toBe(true);
  });
});
