import {
  announceSignedIn,
  announceSignedOut,
  onSignedIn,
  onSignedOut,
} from "../index";

describe("Session started (signal)", () => {
  it("notifies every subscribed listener", () => {
    const first = jest.fn();
    const second = jest.fn();
    const stopFirst = onSignedIn(first);
    const stopSecond = onSignedIn(second);

    announceSignedIn();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    stopFirst();
    stopSecond();
  });

  it("stops notifying a listener after it unsubscribes", () => {
    const listener = jest.fn();
    const other = jest.fn();
    const stop = onSignedIn(listener);
    const stopOther = onSignedIn(other);

    stop();
    announceSignedIn();

    expect(other).toHaveBeenCalledTimes(1);
    expect(listener).not.toHaveBeenCalled();
    stopOther();
  });

  it("is a different signal from the end of the session", () => {
    const started = jest.fn();
    const ended = jest.fn();
    const stopStarted = onSignedIn(started);
    const stopEnded = onSignedOut(ended);

    announceSignedIn();
    expect(started).toHaveBeenCalledTimes(1);
    expect(ended).not.toHaveBeenCalled();

    announceSignedOut();
    expect(started).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledTimes(1);
    stopStarted();
    stopEnded();
  });
});
