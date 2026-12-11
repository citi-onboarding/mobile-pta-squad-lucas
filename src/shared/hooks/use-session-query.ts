import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { haptics } from "@/services/haptics";
import { HttpError } from "@/services/http";
import {
  onSessionRejected,
  onSignedIn,
  onSignedOut,
  reportSessionRejected,
  sessionStore,
} from "@/services/session";

import type { CachedResult } from "../utils";

export type SessionQueryState<T> =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "failed"; reason: string }
  | {
      status: "ready";
      data: T;
      fetchedAt: Date;
      fresh: boolean;
      refreshing: boolean;
      refreshError: string | null;
    };

/** The sentences shown when a request fails. */
export type FailureMessages = { network: string; server: string };

// The last data shown per query, kept while the session lasts: going back to
// a tab shows it at once and refreshes it quietly, instead of a skeleton.
const lastReady = new Map<string, SessionQueryState<unknown>>();
const forgetAll = () => lastReady.clear();
onSignedOut(forgetAll);
onSessionRejected(forgetAll);

/**
 * Reads data that needs the session, with the states every signed-in screen
 * shares (the churn-risk list's behavior, S3-06):
 *
 * - no session: `signedOut`, so the screen goes back to the sign-in;
 * - `401`: reports the rejected session, which ends it everywhere;
 * - a failure keeps the data already on screen and tells why;
 * - without connectivity the last stored copy shows, as not fresh;
 * - coming back to the tab refreshes quietly; signing out clears it.
 */
export function useSessionQuery<T>(
  key: string,
  request: (credential: string) => Promise<CachedResult<T>>,
  failure: FailureMessages,
) {
  const [state, setState] = useState<SessionQueryState<T>>(
    () =>
      (lastReady.get(key) as SessionQueryState<T> | undefined) ?? {
        status: "loading",
      },
  );

  useEffect(() => {
    if (state.status === "ready" && !state.refreshing)
      lastReady.set(key, state);
    if (state.status === "signedOut") lastReady.delete(key);
  }, [key, state]);

  // Read when a request ends, so a new function does not refetch.
  const latest = useRef({ request, failure });
  useEffect(() => {
    latest.current = { request, failure };
  }, [request, failure]);

  // One request at a time: a second pull or tap while one runs joins it.
  const inFlight = useRef<Promise<boolean> | null>(null);
  // The credential of the last request, so that the start of the session it
  // belongs to (a restore, announced after this tab already read) does not
  // send the same request again.
  const requestedWith = useRef<string | null>(null);
  // Counts the sessions this tab saw end: an answer to a request made before
  // the last one ended belongs to the previous account and is dropped.
  const session = useRef(0);
  const fetchData = useCallback((): Promise<boolean> => {
    if (inFlight.current) return inFlight.current;
    const startedIn = session.current;
    const ended = () => startedIn !== session.current;
    const pending: Promise<boolean> = sessionStore
      .load()
      .catch(() => null)
      .then((stored) => {
        requestedWith.current = stored?.credential ?? null;
        return stored ? latest.current.request(stored.credential) : null;
      })
      .then(
        (result) => {
          if (ended()) return false;
          setState(
            result
              ? {
                  status: "ready",
                  data: result.data,
                  fetchedAt: result.fetchedAt,
                  fresh: result.fresh,
                  refreshing: false,
                  refreshError: null,
                }
              : { status: "signedOut" },
          );
          return result?.fresh ?? false;
        },
        (error: unknown) => {
          if (ended()) return false;
          if (error instanceof HttpError && error.status === 401) {
            reportSessionRejected();
            setState({ status: "signedOut" });
            return false;
          }
          const reason =
            error instanceof HttpError && error.isNetworkError
              ? latest.current.failure.network
              : latest.current.failure.server;
          setState((current) =>
            current.status === "ready"
              ? { ...current, refreshing: false, refreshError: reason }
              : { status: "failed", reason },
          );
          return false;
        },
      );
    inFlight.current = pending;
    void pending.finally(() => {
      if (inFlight.current === pending) inFlight.current = null;
    });
    return pending;
  }, []);

  const load = useCallback(() => {
    setState({ status: "loading" });
    return fetchData();
  }, [fetchData]);

  const refresh = useCallback(() => {
    setState((current) =>
      current.status === "ready" ? { ...current, refreshing: true } : current,
    );
    // A manual refresh that brought new data ends with a light tick.
    return fetchData().then((updated) => {
      if (updated) haptics.select();
    });
  }, [fetchData]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // The tab stays mounted while the session lasts: leaving the session
  // clears what is on screen, so the next one never sees it.
  useEffect(() => {
    const clear = () => {
      session.current += 1;
      inFlight.current = null;
      requestedWith.current = null;
      setState({ status: "loading" });
    };
    const stopSignOut = onSignedOut(clear);
    const stopRejected = onSessionRejected(clear);
    return () => {
      stopSignOut();
      stopRejected();
    };
  }, []);

  // A tab mounted before the sign-in (Avisos, for the badge) reads its data
  // as soon as the session starts, without waiting to be visited.
  useEffect(
    () =>
      onSignedIn(() => {
        void sessionStore
          .load()
          .catch(() => null)
          .then((stored) => {
            if (stored && stored.credential === requestedWith.current) return;
            return load();
          });
      }),
    [load],
  );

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
        : fetchData());
    }, [fetchData, load]),
  );

  const busy =
    state.status === "loading" ||
    (state.status === "ready" && state.refreshing);

  return { state, busy, retry: load, refresh };
}
