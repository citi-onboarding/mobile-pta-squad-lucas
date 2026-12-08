import { onSessionRejected, reportSessionRejected } from "../index";

describe("Session rejected by a data query (signal)", () => {
  it("notifies every subscribed listener", () => {
    const first = jest.fn();
    const second = jest.fn();
    const stopFirst = onSessionRejected(first);
    const stopSecond = onSessionRejected(second);

    reportSessionRejected();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    stopFirst();
    stopSecond();
  });

  it("stops notifying a listener after it unsubscribes", () => {
    const listener = jest.fn();
    const stop = onSessionRejected(listener);

    stop();
    reportSessionRejected();

    expect(listener).not.toHaveBeenCalled();
  });
});
