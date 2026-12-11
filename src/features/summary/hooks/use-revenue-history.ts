import { useEffect, useState } from "react";

import { getSessionWeek } from "../services/get-session-week";
import { shiftCalendarDay } from "../utils/format";

/** A closed week of the history; `totalCents` is `null` when it failed to load. */
export type HistoryWeek = {
  weekStart: string;
  weekEnd: string;
  totalCents: number | null;
};

/** The seven weeks before the current one. */
const WEEKS_BEFORE = 7;

/**
 * The revenue of the seven weeks before `currentWeekStart`, oldest first,
 * loaded in parallel once the current week is known. A week that fails is a
 * gap (`totalCents: null`); a `401` ends the session like any other query.
 * `reloadKey` changes when the home reloads, and the history reloads with it.
 */
export function useRevenueHistory(
  currentWeekStart: string | undefined,
  reloadKey: number,
) {
  const [weeks, setWeeks] = useState<HistoryWeek[] | null>(null);

  useEffect(() => {
    if (!currentWeekStart) return;
    let live = true;
    const starts = Array.from({ length: WEEKS_BEFORE }, (_, i) =>
      shiftCalendarDay(currentWeekStart, -7 * (WEEKS_BEFORE - i)),
    );
    void Promise.allSettled(starts.map((start) => getSessionWeek(start))).then(
      (results) => {
        if (!live) return;
        setWeeks(
          starts.map((weekStart, i) => {
            const result = results[i];
            return {
              weekStart,
              weekEnd: shiftCalendarDay(weekStart, 6),
              totalCents:
                result.status === "fulfilled" && result.value
                  ? result.value.data.totalCents
                  : null,
            };
          }),
        );
      },
    );
    return () => {
      live = false;
    };
  }, [currentWeekStart, reloadKey]);

  /** `weeks` stays `null` until the first answer; later reloads keep the last one. */
  return { weeks };
}
