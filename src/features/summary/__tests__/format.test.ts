import { formatFetchTime } from "../utils/format";

describe("formatFetchTime", () => {
  const now = new Date(2026, 11, 7, 9, 5);

  it("shows only the time for data fetched today", () => {
    expect(formatFetchTime(new Date(2026, 11, 7, 8, 30), now)).toBe("às 08:30");
  });

  it("adds the day for data fetched on another day", () => {
    expect(formatFetchTime(new Date(2026, 11, 4, 17, 40), now)).toBe(
      "em 04/12 às 17:40",
    );
  });
});
