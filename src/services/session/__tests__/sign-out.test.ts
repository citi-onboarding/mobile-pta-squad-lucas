import {
  announceSignedOut,
  onSignOutRequested,
  onSignedOut,
  requestSignOut,
} from "../index";

function deferred() {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

describe("Sign-out request (signal)", () => {
  it("resolves only when every asynchronous listener has finished", async () => {
    const slow = deferred();
    const quick = jest.fn();
    const stopSlow = onSignOutRequested(() => slow.promise);
    const stopQuick = onSignOutRequested(quick);
    let settled = false;

    const request = requestSignOut().then(() => {
      settled = true;
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(quick).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);
    slow.resolve();
    await request;
    expect(settled).toBe(true);
    stopSlow();
    stopQuick();
  });

  it("resolves at once when nobody listens", async () => {
    await expect(requestSignOut()).resolves.toBeUndefined();
  });

  it("stops asking a listener after it unsubscribes", async () => {
    const listener = jest.fn();
    const other = jest.fn();
    const stop = onSignOutRequested(listener);
    const stopOther = onSignOutRequested(other);

    stop();
    await requestSignOut();

    expect(other).toHaveBeenCalledTimes(1);
    expect(listener).not.toHaveBeenCalled();
    stopOther();
  });
});

describe("Session ended (signal)", () => {
  it("notifies every subscribed listener", () => {
    const first = jest.fn();
    const second = jest.fn();
    const stopFirst = onSignedOut(first);
    const stopSecond = onSignedOut(second);

    announceSignedOut();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    stopFirst();
    stopSecond();
  });

  it("stops notifying a listener after it unsubscribes", () => {
    const listener = jest.fn();
    const other = jest.fn();
    const stop = onSignedOut(listener);
    const stopOther = onSignedOut(other);

    stop();
    announceSignedOut();

    expect(other).toHaveBeenCalledTimes(1);
    expect(listener).not.toHaveBeenCalled();
    stopOther();
  });
});
