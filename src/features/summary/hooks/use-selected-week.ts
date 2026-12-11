import { useEffect, useState } from "react";

import type { CachedResult } from "@/shared/utils";

import { getSessionWeek } from "../services/get-session-week";
import type { WeeklyRevenue } from "../types";

type Loaded = {
  weekStart: string;
  /** `null`: the week could not be read and nothing was saved for it. */
  snapshot: CachedResult<WeeklyRevenue> | null;
};

/**
 * The revenue of a past week (`weekStart`), `null` while the current week is
 * shown. `reloadKey` changes when the home refreshes: the week is read again
 * and the last copy stays on screen meanwhile. `loading` is true from the
 * moment a week is chosen until its answer arrives.
 */
export function useSelectedWeek(weekStart: string | null, reloadKey: number) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!weekStart) return;
    let live = true;
    getSessionWeek(weekStart)
      .catch(() => null)
      .then((snapshot) => {
        if (live) setLoaded({ weekStart, snapshot });
      });
    return () => {
      live = false;
    };
  }, [weekStart, reloadKey]);

  const answered = loaded !== null && loaded.weekStart === weekStart;
  return {
    snapshot: answered ? loaded.snapshot : null,
    loading: weekStart !== null && !answered,
  };
}
