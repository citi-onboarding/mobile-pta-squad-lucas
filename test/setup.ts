/**
 * Global test setup, loaded before every suite.
 *
 * The mocks below cover native modules that do not exist in the Jest
 * environment. Without them, any test that mounts the provider tree would fail
 * for reasons unrelated to what it is testing.
 */

jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(undefined),
  hideAsync: jest.fn().mockResolvedValue(undefined),
  setOptions: jest.fn(),
}));

jest.mock("expo-system-ui", () => ({
  setBackgroundColorAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("@expo-google-fonts/barlow", () => ({
  useFonts: () => [true, null],
  Barlow_300Light: "Barlow_300Light",
  Barlow_400Regular: "Barlow_400Regular",
  Barlow_500Medium: "Barlow_500Medium",
  Barlow_600SemiBold: "Barlow_600SemiBold",
}));

// Tailwind directives in the stylesheet are compiled by Metro, not by Jest.
// Only a test that mounts the real `src/app` layout imports it.
jest.mock("@/styles/global.css", () => ({}));

// In-memory fake of the native secure storage. Tests inspect or seed the
// backing map through `jest.requireMock("expo-secure-store").__data`.
jest.mock("expo-secure-store", () => {
  const data = new Map<string, string>();
  return {
    __data: data,
    getItemAsync: jest.fn(async (key: string) => data.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      data.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      data.delete(key);
    }),
  };
});

// The GL surface and the motion sensor are device hardware. The fake GLView
// never creates a context, so the scene draws nothing and the connection goes
// straight to the destination (the scene's no-GL fallback).
jest.mock("expo-gl", () => {
  const { View } = jest.requireActual("react-native");
  return { GLView: View };
});

jest.mock("expo-sensors", () => ({
  DeviceMotion: {
    isAvailableAsync: jest.fn().mockResolvedValue(false),
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
}));

// The fingerprint reader: no hardware by default, so the app never locks.
// A test that needs the lock changes these answers through `jest.mocked`.
jest.mock("expo-local-authentication", () => ({
  hasHardwareAsync: jest.fn().mockResolvedValue(false),
  isEnrolledAsync: jest.fn().mockResolvedValue(false),
  authenticateAsync: jest.fn().mockResolvedValue({ success: false }),
}));

// Official in-memory mock of the library, with its own backing store.
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual(
    "@react-native-async-storage/async-storage/jest/async-storage-mock",
  ),
);

// Every test starts with clean mocks.
afterEach(() => {
  jest.clearAllMocks();
});

// ...and an empty secure store.
afterEach(() => {
  jest.requireMock("expo-secure-store").__data.clear();
});

// ...and an empty AsyncStorage.
afterEach(async () => {
  const mock = jest.requireMock("@react-native-async-storage/async-storage");
  await (mock.default ?? mock).clear();
});
