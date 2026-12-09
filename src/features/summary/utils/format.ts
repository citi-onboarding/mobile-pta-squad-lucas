const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const percentFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Formats an integer amount in cents into Brazilian Reais (`R$`). */
export function formatBrl(cents: number): string {
  return brlFormatter.format(cents / 100);
}

/** Formats a percentage variation with explicit sign and Brazilian decimal comma. */
export function formatChangePct(changePct: number): string {
  const sign = changePct > 0 ? "+" : changePct < 0 ? "-" : "";
  return `${sign}${percentFormatter.format(Math.abs(changePct))}%`;
}

/** Formats a local timestamp as `HH:mm`. */
export function formatTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function shiftCalendarDay(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatWeekRange(weekStart: string, weekEnd: string): string {
  const formatDay = (day: string) =>
    day.slice(5).split("-").reverse().join("/");
  const startYear = weekStart.slice(0, 4);
  const endYear = weekEnd.slice(0, 4);
  const start = formatDay(weekStart);
  const end = formatDay(weekEnd);
  return startYear === endYear
    ? `${start} a ${end}/${endYear}`
    : `${start}/${startYear} a ${end}/${endYear}`;
}
