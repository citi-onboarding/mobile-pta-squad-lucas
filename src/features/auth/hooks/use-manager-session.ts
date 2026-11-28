import { useCallback, useState } from "react";

import { sessionStore } from "@/services/session";

import { messages } from "../messages";
import { signInFailureMessage } from "../services/error-messages";
import { authService } from "../services/auth-service";

export type SessionState =
  { status: "signedOut"; notice: string | null } | { status: "signedIn" };

export function useManagerSession() {
  const [state, setState] = useState<SessionState>({
    status: "signedOut",
    notice: null,
  });
  const [signingIn, setSigningIn] = useState(false);

  const signIn = useCallback(async (email: string, password: string) => {
    setSigningIn(true);
    setState({ status: "signedOut", notice: null });
    try {
      const { user, accessToken } = await authService.login(email, password);
      if (user.role !== "MANAGER") {
        // Best effort: the refusal is shown even when the server cannot be reached.
        await authService.logout(accessToken).catch(() => undefined);
        setState({ status: "signedOut", notice: messages.managerOnly });
        return;
      }
      await sessionStore.save({ credential: accessToken, user });
      setState({ status: "signedIn" });
    } catch (error) {
      setState({ status: "signedOut", notice: signInFailureMessage(error) });
    } finally {
      setSigningIn(false);
    }
  }, []);

  return { state, signingIn, signIn };
}
