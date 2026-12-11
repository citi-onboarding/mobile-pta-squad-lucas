import { act, renderWithProviders, screen } from "@test/render";
import { ScrollView, Text } from "react-native";
import {
  fireGestureHandler,
  getByGestureTestId,
} from "react-native-gesture-handler/jest-utils";

import { PullRefreshArea, usePullRefresh } from "../pull-refresh";

function List({
  refreshing,
  onRefresh = jest.fn(),
}: {
  refreshing: boolean;
  onRefresh?: () => void;
}) {
  const { scrollProps, gesture, indicator, contentStyle } = usePullRefresh(
    refreshing,
    onRefresh,
  );
  return (
    <PullRefreshArea
      gesture={gesture}
      indicator={indicator}
      contentStyle={contentStyle}
    >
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

// The plug's animations update a view: the drag and the time that follows it
// run inside `act`, and the test ends with the animations finished.
const pull = (translations: number[]) =>
  act(async () => {
    fireGestureHandler(
      getByGestureTestId("pull-refresh"),
      translations.map((translationY) => ({ translationY })),
    );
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

    await pull([40, 100]);
    await settle();

    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh when the pull stops short of the threshold", async () => {
    const onRefresh = jest.fn();
    await renderWithProviders(
      <List refreshing={false} onRefresh={onRefresh} />,
    );

    await pull([30]);
    await settle();

    expect(onRefresh).not.toHaveBeenCalled();
  });

  it("does not refresh again while it is already refreshing", async () => {
    const onRefresh = jest.fn();
    await renderWithProviders(<List refreshing onRefresh={onRefresh} />);

    await pull([120]);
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
