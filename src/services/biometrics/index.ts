import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

// The device's fingerprint or face reader. A device API, so it lives at the
// boundary: on web there is none, and any failure reads as "not available".

export type BiometricResult = "success" | "cancel" | "error";

/** Whether the device has a reader with at least one fingerprint or face enrolled. */
export async function isAvailable(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    return (
      (await LocalAuthentication.hasHardwareAsync()) &&
      (await LocalAuthentication.isEnrolledAsync())
    );
  } catch {
    return false;
  }
}

/**
 * Asks the reader to confirm the owner. The device's own PIN or pattern stays
 * as the alternative when the reader fails.
 */
export async function authenticate(): Promise<BiometricResult> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Desbloquear a DistriLux",
      cancelLabel: "Cancelar",
      disableDeviceFallback: false,
    });
    if (result.success) return "success";
    return result.error === "user_cancel" ||
      result.error === "system_cancel" ||
      result.error === "app_cancel"
      ? "cancel"
      : "error";
  } catch {
    return "error";
  }
}

export const biometrics = { isAvailable, authenticate };
