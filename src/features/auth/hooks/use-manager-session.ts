import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";

import { biometrics } from "@/services/biometrics";
import { HttpError } from "@/services/http";
import {
  announceSignedIn,
  announceSignedOut,
  onSessionRejected,
  onSignOutRequested,
  sessionStore,
  setPrivacyCover,
  setSessionGate,
  type SessionUser,
  type StoredSession,
} from "@/services/session";
import { biometricPreference } from "@/services/storage";
import { clearCachedData } from "@/shared/utils";

import { messages } from "../messages";
import { authService } from "../services/auth-service";
import { signInFailureMessage } from "../services/error-messages";

export type SessionState =
  | { status: "checking" }
  | { status: "signedOut"; notice: string | null }
  // A stored session waiting for the fingerprint: the credential stays out of
  // the state until the owner is confirmed.
  | { status: "locked"; user: SessionUser }
  | {
      status: "signedIn";
      credential: string;
      user: SessionUser;
      verifyError: string | null;
      /** A check started by `retry` is pending. */
      verifying?: boolean;
      signingOut?: boolean;
    };

/** Back from the background after this long, an open session asks again. */
const LOCK_AFTER_MS = 30 * 1000;

/** The fingerprint is asked for only when turned on and still enrolled. */
async function canAskFingerprint() {
  return (await biometricPreference.read()) && (await biometrics.isAvailable());
}

/** What the server said about a stored session, not yet applied. */
type Checked = { me: SessionUser } | { error: unknown };

/** Whether the server refused the session: a `401`, or a role that is not manager. */
function isRefused(outcome: Checked) {
  return "error" in outcome
    ? outcome.error instanceof HttpError && outcome.error.status === 401
    : outcome.me.role !== "MANAGER";
}

/** The session of a signed-in state, as the lock keeps it. */
function storedFrom(state: { credential: string; user: SessionUser }) {
  return { credential: state.credential, user: state.user };
}

/** The session behind the lock screen, and the check running meanwhile. */
type Pending = {
  stored: StoredSession;
  startedAt: number;
  check: Promise<Checked>;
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
  // Bumped on sign-out and on every lock, so that a check that began before
  // is ignored when it answers.
  const generation = useRef(0);
  // A ref, because two presses can happen before the next render.
  const signOutPending = useRef(false);
  // Read by the rejection listener, which outlives a single render.
  const currentState = useRef(state);
  // The lock screen's session and its check; read by unlock.
  const pendingCheck = useRef<Pending | null>(null);
  const unlocking = useRef(false);
  const [unlockingNow, setUnlocking] = useState(false);
  const backgroundAt = useRef<number | null>(null);

  useEffect(() => {
    currentState.current = state;
  }, [state]);

  // The gate every tab obeys: open only while the session is confirmed. A
  // layout effect, so that it closes before the first paint of a cold start.
  const confirmed = state.status === "signedIn";
  useLayoutEffect(() => {
    setSessionGate(confirmed ? "open" : "closed");
    // The lock screen or the sign-in shows nothing of the session: the
    // privacy cover goes once they are in place.
    if (!confirmed) setPrivacyCover(false);
  }, [confirmed]);
  useLayoutEffect(
    () => () => {
      setSessionGate("open");
      setPrivacyCover(false);
    },
    [],
  );

  // The cover goes up the moment the app leaves the foreground, when there is
  // no time to read the storage: the choice is learned now.
  useEffect(() => {
    void biometricPreference.read();
  }, []);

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
        generation.current += 1;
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

  // Applies what the server said about a stored session.
  const applyResult = useCallback(
    async (stored: StoredSession, result: Checked, startedAt: number) => {
      if (startedAt !== generation.current) return;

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
      if (startedAt !== generation.current) return;
      setState({
        status: "signedIn",
        credential: stored.credential,
        user: me,
        verifyError: null,
      });
    },
    [rejectSession],
  );

  const check = useCallback(
    (stored: StoredSession): Promise<Checked> =>
      authService.me(stored.credential).then(
        (me) => ({ me }),
        (error: unknown) => ({ error }),
      ),
    [],
  );

  const verify = useCallback(
    async (
      stored: StoredSession,
      startedAt: number,
      minimumWait?: Promise<void>,
    ) => {
      const result = await check(stored);
      await minimumWait;
      await applyResult(stored, result, startedAt);
    },
    [check, applyResult],
  );

  // Shows the lock screen for `stored`; the check runs behind it.
  const lock = useCallback(
    (stored: StoredSession) => {
      // Whatever was being checked before this lock is old: it is ignored.
      generation.current += 1;
      const startedAt = generation.current;
      const result = check(stored);
      const pending: Pending = { stored, startedAt, check: result };
      pendingCheck.current = pending;
      setState({ status: "locked", user: stored.user });
      // A session the server refuses never asks for the fingerprint.
      void result.then(async (outcome) => {
        if (pendingCheck.current !== pending) return;
        const refused = isRefused(outcome);
        if (!refused) return;
        pendingCheck.current = null;
        await applyResult(stored, outcome, startedAt);
      });
    },
    [check, applyResult],
  );

  // Loads the stored session and verifies it. Used on mount and by `retry`.
  const restore = useCallback(
    (minimumWait?: Promise<void>, canLock = false) => {
      // Read before the session loads: a lock that comes meanwhile outdates it.
      const startedAt = generation.current;
      return loadSession().then(async (stored) => {
        if (!stored) {
          setState({ status: "signedOut", notice: null });
          return;
        }
        const available = canLock ? await canAskFingerprint() : null;
        if (canLock && available) {
          lock(stored);
          return;
        }
        return verify(stored, startedAt, minimumWait);
      });
    },
    [verify, lock],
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
    void restore(undefined, true);
  }, [restore]);

  // Out of the foreground (app switcher or background), an open session is
  // covered at once; back after a while, it locks again and is checked anew.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        backgroundAt.current ??= Date.now();
        if (
          currentState.current.status === "signedIn" &&
          biometricPreference.isOnNow()
        )
          setPrivacyCover(true);
        return;
      }
      const away = backgroundAt.current;
      backgroundAt.current = null;
      const current = currentState.current;
      if (
        away === null ||
        Date.now() - away < LOCK_AFTER_MS ||
        current.status !== "signedIn"
      ) {
        setPrivacyCover(false);
        return;
      }
      const stored = storedFrom(current);
      void canAskFingerprint().then((available) => {
        // Locking takes the cover away once the lock screen is in place.
        if (available && currentState.current.status === "signedIn") {
          lock(stored);
          return;
        }
        setPrivacyCover(false);
      });
    });
    return () => subscription.remove();
  }, [lock]);

  const unlock = useCallback(async () => {
    const pending = pendingCheck.current;
    if (!pending || unlocking.current) return;
    unlocking.current = true;
    setUnlocking(true);
    try {
      const outcome = await biometrics.authenticate();
      if (outcome !== "success") return;
      const result = await pending.check;
      if (pendingCheck.current !== pending) return;
      pendingCheck.current = null;
      await applyResult(pending.stored, result, pending.startedAt);
    } finally {
      unlocking.current = false;
      setUnlocking(false);
    }
  }, [applyResult]);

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

  // Ends the session on the device and on the server.
  const endSession = useCallback(async () => {
    if (signOutPending.current) return;
    signOutPending.current = true;
    generation.current += 1;
    pendingCheck.current = null;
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
  // "Sair" always ends the session, whatever the fingerprint unlock says.
  useEffect(() => onSignOutRequested(endSession), [endSession]);

  return {
    state,
    signingIn,
    signIn,
    signOut: endSession,
    retry,
    unlock,
    unlocking: unlockingNow,
    /** From the lock screen: ends the stored session and opens the sign-in. */
    switchAccount: endSession,
  };
}
