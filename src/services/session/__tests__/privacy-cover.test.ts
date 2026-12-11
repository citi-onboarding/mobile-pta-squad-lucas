import {
  isPrivacyCoverUp,
  onPrivacyCoverChange,
  setPrivacyCover,
} from "../index";

afterEach(() => setPrivacyCover(false));

describe("Privacy cover", () => {
  it("is down until the session owner raises it", () => {
    expect(isPrivacyCoverUp()).toBe(false);
  });

  it("tells the listeners when it changes, and only then", () => {
    const listener = jest.fn();
    const stop = onPrivacyCoverChange(listener);

    setPrivacyCover(true);
    setPrivacyCover(true);
    expect(isPrivacyCoverUp()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    setPrivacyCover(false);
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    setPrivacyCover(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
