import { useCallback, useEffect, useRef, useState } from "react";

import { HttpError } from "@/services/http";
import {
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
      user: SessionUser;
      verifyError: string | null;
      /** A check started by `retry` is pending. */
      verifying?: boolean;
    };

/** Keeps a retry perceivable even when it fails immediately. */
const MINIMUM_RETRY_MS = 600;

/**
 * Ends the local session: removes the stored session and the cached copies.
 * A failure to clear the copies never blocks the user.
 */
async function endLocalSession() {
  await sessionStore.clear();
  await clearCachedData().catch(() => undefined);
}

/** Best effort: a failure to end the server session is ignored. */
async function endServerSession(credential: string) {
  await authService.logout(credential).catch(() => undefined);
}

export function useManagerSession() {
  const [state, setState] = useState<SessionState>({ status: "checking" });
  const [signingIn, setSigningIn] = useState(false);
  // Bumped on sign-out, so that a check still in flight is ignored.
  const signOutCount = useRef(0);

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
            user: stored.user,
            verifyError: signInFailureMessage(error),
          });
        }
        return;
      }

      const { me } = result;
      if (me.role !== "MANAGER") {
        await endServerSession(stored.credential);
        await endLocalSession();
        setState({ status: "signedOut", notice: messages.managerOnly });
        return;
      }
      await sessionStore.save({ credential: stored.credential, user: me });
      setState({ status: "signedIn", user: me, verifyError: null });
    },
    [],
  );

  // Loads the stored session and verifies it. Used on mount and by `retry`.
  const restore = useCallback(
    (minimumWait?: Promise<void>) =>
      sessionStore.load().then((stored) => {
        if (stored) return verify(stored, minimumWait);
        setState({ status: "signedOut", notice: null });
      }),
    [verify],
  );

  const retry = useCallback(() => {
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

  const signIn = useCallback(async (email: string, password: string) => {
    setSigningIn(true);
    setState({ status: "signedOut", notice: null });
    try {
      const { user, accessToken } = await authService.login(email, password);
      if (user.role !== "MANAGER") {
        await endServerSession(accessToken);
        await endLocalSession();
        setState({ status: "signedOut", notice: messages.managerOnly });
        return;
      }
      await sessionStore.save({ credential: accessToken, user });
      setState({ status: "signedIn", user, verifyError: null });
    } catch (error) {
      setState({ status: "signedOut", notice: signInFailureMessage(error) });
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    signOutCount.current += 1;
    const stored = await sessionStore.load();
    if (stored) await endServerSession(stored.credential);
    await endLocalSession();
    setState({ status: "signedOut", notice: null });
  }, []);

  return { state, signingIn, signIn, signOut, retry };
}
