/**
 * Brazilian formats for money and dates, without Intl: the same output on
 * Hermes, on the web and in Jest.
 */

const thousands = (value: number) =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * `R$ 1.234,56` (`-R$ 1.234,56` when negative) from the API's integer cents:
 * every amount in the app, per RN-13.
 */
export function formatMoney(cents: number): string {
  const whole = Math.round(cents);
  const abs = Math.abs(whole);
  const reais = Math.floor(abs / 100);
  return `${whole < 0 ? "-" : ""}R$ ${thousands(reais)},${pad(abs % 100)}`;
}

/**
 * `dd/MM/yyyy` for a calendar date `YYYY-MM-DD`. No `Date`: parsing it would
 * read UTC midnight and show the previous day west of Greenwich.
 */
export function formatCalendarDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

/** `dd/MM/yyyy às HH:mm` in the device's time zone, today included. */
export function formatFetchedAt(fetchedAt: Date): string {
  const date = `${pad(fetchedAt.getDate())}/${pad(fetchedAt.getMonth() + 1)}/${fetchedAt.getFullYear()}`;
  return `${date} às ${pad(fetchedAt.getHours())}:${pad(fetchedAt.getMinutes())}`;
}
