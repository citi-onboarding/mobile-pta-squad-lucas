import { useCallback, useEffect, useRef, useState } from "react";

import { HttpError } from "@/services/http";
import {
  announceSignedIn,
  announceSignedOut,
  onSessionRejected,
  onSignOutRequested,
  sessionStore,
  type SessionUser,
  type StoredSession,
} from "@/services/session";
import { clearCachedData } from "@/shared/utils";

import { messages } from "../messages";
import { authService } from "../services/auth-service";
import { signInFailureMessage } from "../services/error-messages";

export type SessionState =
  | { status: "checking" }
  | { status: "signedOut"; notice: string | null }
  | {
      status: "signedIn";
      credential: string;
      user: SessionUser;
      verifyError: string | null;
      /** A check started by `retry` is pending. */
      verifying?: boolean;
      signingOut?: boolean;
    };

/** Keeps a retry perceivable even when it fails immediately. */
const MINIMUM_RETRY_MS = 600;

/**
 * Ends the local session: removes the stored session and the cached copies.
 * A failure to clear the copies never blocks the user.
 */
async function endLocalSession() {
  // A credential that cannot be deleted never blocks the rest of the sign-out.
  await sessionStore.clear().catch(() => undefined);
  await clearCachedData().catch(() => undefined);
}

/** Best effort: a failure to end the server session is ignored. */
async function endServerSession(credential: string) {
  await authService.logout(credential).catch(() => undefined);
}

/** A session that cannot be read counts as no session. */
function loadSession() {
  return sessionStore.load().catch(() => null);
}

export function useManagerSession() {
  const [state, setState] = useState<SessionState>({ status: "checking" });
  const [signingIn, setSigningIn] = useState(false);
  // Bumped on sign-out, so that a check still in flight is ignored.
  const signOutCount = useRef(0);
  // A ref, because two presses can happen before the next render.
  const signOutPending = useRef(false);
  // Read by the rejection listener, which outlives a single render.
  const currentState = useRef(state);

  useEffect(() => {
    currentState.current = state;
  }, [state]);

  // A session started (sign-in, or a stored one restored, verified or not):
  // the tabs that were mounted before it read their data now. A retry of the
  // check keeps the same session and announces nothing.
  const signedIn = state.status === "signedIn";
  useEffect(() => {
    if (signedIn) announceSignedIn();
  }, [signedIn]);

  // A data query rejected by the server ends the session like a `401` on restore.
  useEffect(
    () =>
      onSessionRejected(() => {
        if (currentState.current.status !== "signedIn") return;
        signOutCount.current += 1;
        void endLocalSession().then(() =>
          setState({ status: "signedOut", notice: messages.expired }),
        );
      }),
    [],
  );

  // Ends a session the server opened but the app will not keep.
  const rejectSession = useCallback(
    async (credential: string, notice: string) => {
      await endServerSession(credential);
      await endLocalSession();
      setState({ status: "signedOut", notice });
    },
    [],
  );

  const verify = useCallback(
    async (stored: StoredSession, minimumWait?: Promise<void>) => {
      const startedAt = signOutCount.current;
      const result = await authService.me(stored.credential).then(
        (me) => ({ me }),
        (error: unknown) => ({ error }),
      );
      await minimumWait;
      if (startedAt !== signOutCount.current) return;

      if ("error" in result) {
        const { error } = result;
        if (error instanceof HttpError && error.status === 401) {
          await endLocalSession();
          setState({ status: "signedOut", notice: messages.expired });
        } else {
          setState({
            status: "signedIn",
            credential: stored.credential,
            user: stored.user,
            verifyError: signInFailureMessage(error),
          });
        }
        return;
      }

      const { me } = result;
      if (me.role !== "MANAGER") {
        await rejectSession(stored.credential, messages.managerOnly);
        return;
      }
      // The stored identity is only a fallback: failing to update it is harmless.
      await sessionStore
        .save({ credential: stored.credential, user: me })
        .catch(() => undefined);
      if (startedAt !== signOutCount.current) return;
      setState({
        status: "signedIn",
        credential: stored.credential,
        user: me,
        verifyError: null,
      });
    },
    [rejectSession],
  );

  // Loads the stored session and verifies it. Used on mount and by `retry`.
  const restore = useCallback(
    (minimumWait?: Promise<void>) =>
      loadSession().then((stored) => {
        if (stored) return verify(stored, minimumWait);
        setState({ status: "signedOut", notice: null });
      }),
    [verify],
  );

  const retry = useCallback(() => {
    if (signOutPending.current) return;
    setState((current) =>
      current.status === "signedIn" ? { ...current, verifying: true } : current,
    );
    return restore(
      new Promise<void>((resolve) => setTimeout(resolve, MINIMUM_RETRY_MS)),
    );
  }, [restore]);

  useEffect(() => {
    void restore();
  }, [restore]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setSigningIn(true);
      setState({ status: "signedOut", notice: null });
      try {
        const { user, accessToken } = await authService.login(email, password);
        if (user.role !== "MANAGER") {
          await rejectSession(accessToken, messages.managerOnly);
          return;
        }
        try {
          await sessionStore.save({ credential: accessToken, user });
        } catch {
          await rejectSession(accessToken, messages.sessionNotSaved);
          return;
        }
        setState({
          status: "signedIn",
          credential: accessToken,
          user,
          verifyError: null,
        });
      } catch (error) {
        setState({ status: "signedOut", notice: signInFailureMessage(error) });
      } finally {
        setSigningIn(false);
      }
    },
    [rejectSession],
  );

  const expireSession = useCallback(async () => {
    signOutCount.current += 1;
    await endLocalSession();
    setState({ status: "signedOut", notice: messages.expired });
  }, []);

  const signOut = useCallback(async () => {
    if (signOutPending.current) return;
    signOutPending.current = true;
    signOutCount.current += 1;
    setState((current) =>
      current.status === "signedIn"
        ? { ...current, signingOut: true }
        : current,
    );
    const stored = await loadSession();
    if (stored) await endServerSession(stored.credential);
    await endLocalSession();
    signOutPending.current = false;
    setState({ status: "signedOut", notice: null });
    // After the sign-in form is on its way: screens forget the session now.
    announceSignedOut();
  }, []);

  // The profile card asks, from the frame, and waits for this to finish.
  useEffect(() => onSignOutRequested(signOut), [signOut]);

  return { state, signingIn, signIn, signOut, retry, expireSession };
}
