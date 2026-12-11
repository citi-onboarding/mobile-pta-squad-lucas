import { getSessionGate, onSessionGateChange, setSessionGate } from "../index";

afterEach(() => setSessionGate("open"));

describe("Session gate", () => {
  it("is open until a session owner closes it", () => {
    expect(getSessionGate()).toBe("open");
  });

  it("tells the listeners when it changes, and only then", () => {
    const listener = jest.fn();
    const stop = onSessionGateChange(listener);

    setSessionGate("closed");
    setSessionGate("closed");
    expect(getSessionGate()).toBe("closed");
    expect(listener).toHaveBeenCalledTimes(1);

    setSessionGate("open");
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    setSessionGate("closed");
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
