import { act, fireEvent, renderWithProviders, screen } from "@test/render";
import { ScrollView, Text } from "react-native";

import { PullRefreshArea, usePullRefresh } from "../pull-refresh";

function List({
  refreshing,
  onRefresh = jest.fn(),
}: {
  refreshing: boolean;
  onRefresh?: () => void;
}) {
  const { scrollProps, indicator, contentStyle } = usePullRefresh(
    refreshing,
    onRefresh,
  );
  return (
    <PullRefreshArea indicator={indicator} contentStyle={contentStyle}>
      <ScrollView testID="list" {...scrollProps}>
        <Text>Linha</Text>
      </ScrollView>
    </PullRefreshArea>
  );
}

const plug = () =>
  screen.getByTestId("refresh-plug", { includeHiddenElements: true });

// What the plug reports: it is busy exactly while the list refreshes.
const busy = () => plug().props["aria-busy"];

// The plug's animations update a view: touches and the time that follows them
// run inside `act`, and the test ends with the animations finished.
const touch = (type: string, pageY: number) =>
  act(async () => {
    fireEvent(screen.getByTestId("list"), type, { nativeEvent: { pageY } });
  });
const settle = () =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(500);
  });

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("Pull to refresh", () => {
  it("shows the plug while the list refreshes", async () => {
    await renderWithProviders(<List refreshing />);

    expect(busy()).toBe(true);
  });

  it("is idle when nothing is refreshing", async () => {
    await renderWithProviders(<List refreshing={false} />);

    expect(busy()).toBe(false);
  });

  it("refreshes when the list is pulled down past the threshold and let go", async () => {
    const onRefresh = jest.fn();
    await renderWithProviders(
      <List refreshing={false} onRefresh={onRefresh} />,
    );

    await touch("touchStart", 100);
    await touch("touchMove", 140);
    await touch("touchMove", 200);
    await touch("touchEnd", 200);
    await settle();

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh when the pull stops short of the threshold", async () => {
    const onRefresh = jest.fn();
    await renderWithProviders(
      <List refreshing={false} onRefresh={onRefresh} />,
    );

    await touch("touchStart", 100);
    await touch("touchMove", 130);
    await touch("touchEnd", 130);
    await settle();

    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("does not refresh again while it is already refreshing", async () => {
    const onRefresh = jest.fn();
    await renderWithProviders(<List refreshing onRefresh={onRefresh} />);

    await touch("touchStart", 100);
    await touch("touchMove", 220);
    await touch("touchEnd", 220);
    await settle();

    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("has no system spinner, the plug is the only indicator", async () => {
    await renderWithProviders(<List refreshing />);

    expect(screen.getByTestId("list").props.refreshControl).toBeUndefined();
  });

  it("keeps the plug away from assistive technology", async () => {
    await renderWithProviders(<List refreshing />);

    expect(plug().props.accessibilityElementsHidden).toBe(true);
  });
});
