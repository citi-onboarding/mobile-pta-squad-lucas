import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { HttpError } from "@/services/http";
import {
  onSignedOut,
  reportSessionRejected,
  sessionStore,
} from "@/services/session";

import { messages } from "../messages";
import { getChurnRisk } from "../services/get-churn-risk";
import type { ChurnRiskList } from "../types";

type ChurnRiskResult = Awaited<ReturnType<typeof getChurnRisk>>;

export type ChurnRiskState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "failed"; reason: string }
  | {
      status: "ready";
      list: ChurnRiskList;
      fetchedAt: Date;
      fresh: boolean;
      refreshing: boolean;
      refreshError: string | null;
    };

function toReady({ data, fetchedAt, fresh }: ChurnRiskResult): ChurnRiskState {
  return {
    status: "ready",
    list: data,
    fetchedAt,
    fresh,
    refreshing: false,
    refreshError: null,
  };
}

function failureReason(error: unknown): string {
  return error instanceof HttpError && error.isNetworkError
    ? messages.network
    : messages.server;
}

function isSessionRejected(error: unknown): boolean {
  return error instanceof HttpError && error.status === 401;
}

const SIGNED_OUT: ChurnRiskState = { status: "signedOut" };

export function useChurnRisk() {
  const [state, setState] = useState<ChurnRiskState>({ status: "loading" });

  // Shared by the first load, "Tentar novamente" and pull-to-refresh: a
  // failure keeps a list already on screen and reports the reason with it.
  const fetchList = useCallback(
    () =>
      sessionStore
        .load()
        .catch(() => null)
        .then((stored) => (stored ? getChurnRisk(stored.credential) : null))
        .then(
          (result) => setState(result ? toReady(result) : SIGNED_OUT),
          (error: unknown) => {
            if (isSessionRejected(error)) {
              reportSessionRejected();
              setState(SIGNED_OUT);
              return;
            }
            const reason = failureReason(error);
            setState((current) =>
              current.status === "ready"
                ? { ...current, refreshing: false, refreshError: reason }
                : { status: "failed", reason },
            );
          },
        ),
    [],
  );

  const load = useCallback(() => {
    setState({ status: "loading" });
    return fetchList();
  }, [fetchList]);

  const refresh = useCallback(() => {
    setState((current) =>
      current.status === "ready" ? { ...current, refreshing: true } : current,
    );
    return fetchList();
  }, [fetchList]);

  // The initial state is already "loading": the first load only fetches.
  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  // The tab stays mounted: when the session ends, the list of that session
  // goes with it, so the next one never sees it before its own answer.
  useEffect(() => onSignedOut(() => setState({ status: "loading" })), []);

  // The tab stays mounted: coming back to it keeps the list on screen and
  // refreshes it quietly; a failure or a missing session loads again. The
  // first focus is the mount, which already fetches.
  const current = useRef(state);
  useEffect(() => {
    current.current = state;
  }, [state]);
  const focusedBefore = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedBefore.current) {
        focusedBefore.current = true;
        return;
      }
      const { status } = current.current;
      void (status === "failed" || status === "signedOut"
        ? load()
        : fetchList());
    }, [fetchList, load]),
  );

  // One value for the header button: a request runs while loading or refreshing.
  const busy =
    state.status === "loading" ||
    (state.status === "ready" && state.refreshing);

  return { state, busy, retry: load, refresh };
}
