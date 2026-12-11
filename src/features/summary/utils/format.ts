const percentFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Formats a percentage variation with explicit sign and Brazilian decimal comma. */
export function formatChangePct(changePct: number): string {
  const sign = changePct > 0 ? "+" : changePct < 0 ? "-" : "";
  return `${sign}${percentFormatter.format(Math.abs(changePct))}%`;
}

const pad = (value: number) => String(value).padStart(2, "0");

const hourMinute = (date: Date) =>
  `${pad(date.getHours())}:${pad(date.getMinutes())}`;

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** `às HH:mm` when `fetchedAt` is today, `em dd/MM às HH:mm` otherwise. */
export function formatFetchTime(fetchedAt: Date, now = new Date()): string {
  if (isSameDay(fetchedAt, now)) return `às ${hourMinute(fetchedAt)}`;
  const day = `${pad(fetchedAt.getDate())}/${pad(fetchedAt.getMonth() + 1)}`;
  return `em ${day} às ${hourMinute(fetchedAt)}`;
}

export function shiftCalendarDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * A short week for the revenue card: `07 a 13/12` within a month,
 * `30/11 a 06/12` across months, and the years only across a new year.
 */
export function formatShortWeekRange(weekStart: string, weekEnd: string) {
  const [startYear, startMonth, startDay] = weekStart.split("-");
  const [endYear, endMonth, endDay] = weekEnd.split("-");
  const end = `${endDay}/${endMonth}`;
  if (startYear !== endYear)
    return `${startDay}/${startMonth}/${startYear} a ${end}/${endYear}`;
  if (startMonth !== endMonth) return `${startDay}/${startMonth} a ${end}`;
  return `${startDay} a ${end}`;
}
