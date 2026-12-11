import { formatFetchedAt, formatMoney } from "../format";

describe("formatMoney", () => {
  it("shows reais with cents and Brazilian separators (RN-13)", () => {
    expect(formatMoney(123_456)).toBe("R$ 1.234,56");
    expect(formatMoney(38_561_427)).toBe("R$ 385.614,27");
    expect(formatMoney(123_456_789_01)).toBe("R$ 123.456.789,01");
  });

  it("keeps two cent digits for small and whole amounts", () => {
    expect(formatMoney(0)).toBe("R$ 0,00");
    expect(formatMoney(5)).toBe("R$ 0,05");
    expect(formatMoney(100)).toBe("R$ 1,00");
  });

  it("puts the minus sign before the currency", () => {
    expect(formatMoney(-123_456)).toBe("-R$ 1.234,56");
  });

  it("never shows a negative zero", () => {
    expect(formatMoney(-0)).toBe("R$ 0,00");
  });
});

describe("formatFetchedAt", () => {
  it("always shows the date and the time, even for today", () => {
    expect(formatFetchedAt(new Date(2026, 11, 9, 14, 32))).toBe(
      "09/12/2026 às 14:32",
    );
  });

  it("pads the day, the month, the hour and the minute", () => {
    expect(formatFetchedAt(new Date(2026, 0, 5, 8, 4))).toBe(
      "05/01/2026 às 08:04",
    );
  });
});
