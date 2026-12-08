const pad = (value: number) => String(value).padStart(2, "0");

const dayMonth = (date: Date) =>
  `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;

const hourMinute = (date: Date) =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** `dd/MM/yyyy` in the device's time zone. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  return `${dayMonth(date)}/${date.getFullYear()}`;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** `HH:mm` when `fetchedAt` is today, `dd/MM às HH:mm` otherwise. */
export function formatFetchTime(fetchedAt: Date, now = new Date()): string {
  return isSameDay(fetchedAt, now)
    ? hourMinute(fetchedAt)
    : `${dayMonth(fetchedAt)} às ${hourMinute(fetchedAt)}`;
}

/**
 * `dd/MM/yyyy` for a calendar date `YYYY-MM-DD`. No `Date`: parsing it would
 * read UTC midnight and show the previous day west of Greenwich.
 */
export function formatCalendarDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}
