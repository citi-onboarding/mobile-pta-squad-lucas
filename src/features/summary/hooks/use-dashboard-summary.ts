import { useCallback, useEffect, useRef, useState } from "react";

import { HttpError } from "@/services/http";
import type { CachedResult } from "@/shared/utils";

import { getSummary, getWeeklyRevenue } from "../services/get-summary";
import type { DashboardSummary, WeeklyRevenue } from "../types";

type SelectedWeek = {
  weekStart: string;
  snapshot?: CachedResult<WeeklyRevenue>;
};

export function useDashboardSummary(
  credential: string,
  onUnauthorized: () => void,
) {
  const [current, setCurrent] = useState<CachedResult<DashboardSummary>>();
  const [selectedWeek, setSelectedWeek] = useState<SelectedWeek | null>(null);
  const weekStart = selectedWeek?.weekStart ?? null;
  const [pending, setPending] = useState<"loading" | "refreshing" | null>(
    "loading",
  );
  const [refreshError, setRefreshError] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(
    async (selected: string | null, mode: "loading" | "refreshing") => {
      if (inFlight.current) return;
      inFlight.current = true;
      setPending(mode);
      setRefreshError(false);

      try {
        const [summaryResult, weekResult] = await Promise.allSettled([
          !selected || mode === "refreshing" ? getSummary(credential) : null,
          selected ? getWeeklyRevenue(credential, selected) : null,
        ]);
        if (!mounted.current) return;
        if (
          [summaryResult, weekResult].some(
            (result) =>
              result.status === "rejected" &&
              result.reason instanceof HttpError &&
              result.reason.status === 401,
          )
        ) {
          onUnauthorized();
          return;
        }

        if (summaryResult.status === "fulfilled" && summaryResult.value) {
          setCurrent(summaryResult.value);
        }
        if (weekResult.status === "fulfilled" && weekResult.value) {
          const snapshot = weekResult.value;
          setSelectedWeek((week) =>
            week && week.weekStart === selected ? { ...week, snapshot } : week,
          );
        }
        if (mode === "refreshing") {
          setRefreshError(
            summaryResult.status === "rejected" ||
              weekResult.status === "rejected",
          );
        }
      } finally {
        inFlight.current = false;
        if (mounted.current) setPending(null);
      }
    },
    [credential, onUnauthorized],
  );

  useEffect(() => {
    void load(null, "loading");
  }, [load]);

  function selectWeek(selected: string | null) {
    if (inFlight.current || selected === weekStart) return;
    setSelectedWeek(selected ? { weekStart: selected } : null);
    setRefreshError(false);
    if (selected) void load(selected, "loading");
  }

  return {
    current,
    weekStart,
    historical: selectedWeek?.snapshot,
    pending,
    refreshError,
    selectWeek,
    refresh: () => void load(weekStart, "refreshing"),
    retry: () => void load(weekStart, "loading"),
  };
}
