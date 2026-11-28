import { useCallback, useEffect, useState } from "react";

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
  | { status: "signedIn"; user: SessionUser; verifyError: string | null };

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

  const verify = useCallback(async (stored: StoredSession) => {
    let me: SessionUser;
    try {
      me = await authService.me(stored.credential);
    } catch (error) {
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

    if (me.role !== "MANAGER") {
      await endServerSession(stored.credential);
      await endLocalSession();
      setState({ status: "signedOut", notice: messages.managerOnly });
      return;
    }
    await sessionStore.save({ credential: stored.credential, user: me });
    setState({ status: "signedIn", user: me, verifyError: null });
  }, []);

  // Loads the stored session and verifies it. Used on mount and by `retry`.
  const restore = useCallback(
    () =>
      sessionStore.load().then((stored) => {
        if (stored) return verify(stored);
        setState({ status: "signedOut", notice: null });
      }),
    [verify],
  );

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
    const stored = await sessionStore.load();
    if (stored) await endServerSession(stored.credential);
    await endLocalSession();
    setState({ status: "signedOut", notice: null });
  }, []);

  return { state, signingIn, signIn, signOut, retry: restore };
}
