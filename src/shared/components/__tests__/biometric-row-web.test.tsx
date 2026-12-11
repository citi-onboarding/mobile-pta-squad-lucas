import { renderWithProviders, screen, waitFor } from "@test/render";
import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";

import { BiometricRow } from "../biometric-row";

const reader = jest.mocked(LocalAuthentication);

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Fingerprint unlock switch on web", () => {
  it("is not offered, even when the reader reports a fingerprint", async () => {
    reader.hasHardwareAsync.mockResolvedValue(true);
    reader.isEnrolledAsync.mockResolvedValue(true);
    jest.replaceProperty(Platform, "OS", "web");

    await renderWithProviders(<BiometricRow />);

    await waitFor(() => expect(reader.hasHardwareAsync).not.toHaveBeenCalled());
    expect(
      screen.queryByRole("switch", { name: "Desbloqueio por digital" }),
    ).toBeNull();
  });
});
