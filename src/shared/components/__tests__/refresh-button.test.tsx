import { fireEvent, renderWithProviders, screen } from "@test/render";

import { RefreshButton } from "../refresh-button";

describe("RefreshButton", () => {
  it("is a labelled button that fires onPress", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <RefreshButton accessibilityLabel="Atualizar lista" onPress={onPress} />,
    );

    const button = screen.getByRole("button", { name: "Atualizar lista" });
    expect(button).toBeEnabled();
    expect(button).not.toBeBusy();

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("is disabled, busy and ignores presses while busy", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <RefreshButton
        accessibilityLabel="Atualizar lista"
        onPress={onPress}
        busy
      />,
    );

    const button = screen.getByRole("button", { name: "Atualizar lista" });
    expect(button).toBeDisabled();
    expect(button).toBeBusy();

    fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
