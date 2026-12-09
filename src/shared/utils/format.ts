/**
 * Brazilian formats for money and dates, without Intl: the same output on
 * Hermes, on the web and in Jest.
 */

const thousands = (value: number) =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** `R$ 385.614`: whole reais, for figures read at a glance. */
export function formatMoneyRounded(cents: number): string {
  const reais = Math.round(cents / 100);
  return `${reais < 0 ? "-" : ""}R$ ${thousands(Math.abs(reais))}`;
}

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * `dd/MM/yyyy` for a calendar date `YYYY-MM-DD`. No `Date`: parsing it would
 * read UTC midnight and show the previous day west of Greenwich.
 */
export function formatCalendarDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

/** `HH:mm` when `fetchedAt` is today, `dd/MM às HH:mm` otherwise. */
export function formatFetchTime(fetchedAt: Date, now = new Date()): string {
  const time = `${pad(fetchedAt.getHours())}:${pad(fetchedAt.getMinutes())}`;
  const today =
    fetchedAt.getFullYear() === now.getFullYear() &&
    fetchedAt.getMonth() === now.getMonth() &&
    fetchedAt.getDate() === now.getDate();
  return today
    ? time
    : `${pad(fetchedAt.getDate())}/${pad(fetchedAt.getMonth() + 1)} às ${time}`;
}
