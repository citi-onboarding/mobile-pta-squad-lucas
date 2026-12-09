import { renderWithProviders, screen } from "@test/render";
import { ScrollView, Text } from "react-native";

import { PullRefreshArea, usePullRefresh } from "../pull-refresh";

function List({ refreshing }: { refreshing: boolean }) {
  const { scrollProps, indicator } = usePullRefresh(refreshing, jest.fn());
  return (
    <PullRefreshArea indicator={indicator}>
      <ScrollView testID="list" {...scrollProps}>
        <Text>Linha</Text>
      </ScrollView>
    </PullRefreshArea>
  );
}

const opacity = () => {
  const style = screen.getByTestId("refresh-plug", {
    includeHiddenElements: true,
  }).props.style;
  return [style].flat().find((s) => s && "opacity" in s)?.opacity;
};

describe("Pull to refresh", () => {
  it("shows the plug while the list refreshes", async () => {
    await renderWithProviders(<List refreshing />);

    expect(opacity()).toBe(1);
  });

  it("keeps the plug out of sight when nothing is refreshing", async () => {
    await renderWithProviders(<List refreshing={false} />);

    expect(opacity()).toBe(0);
  });

  it("hides the system spinner, so the plug is the only indicator", async () => {
    await renderWithProviders(<List refreshing />);

    const control = screen.getByTestId("list").props.refreshControl;
    expect(control.props.tintColor).toBe("transparent");
    expect(control.props.progressBackgroundColor).toBe("transparent");
  });

  it("keeps the plug away from assistive technology", async () => {
    await renderWithProviders(<List refreshing />);

    expect(
      screen.getByTestId("refresh-plug", { includeHiddenElements: true }).props
        .accessibilityElementsHidden,
    ).toBe(true);
  });
});
