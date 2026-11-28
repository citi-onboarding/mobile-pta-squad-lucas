import { useManagerSession } from "../hooks/use-manager-session";

import { SignInForm } from "./sign-in-form";

export function ManagerApp() {
  const { state, signingIn, signIn } = useManagerSession();

  // The signed-in home arrives with the restore and sign-out cycle.
  if (state.status === "signedIn") return null;

  return (
    <SignInForm notice={state.notice} pending={signingIn} onSubmit={signIn} />
  );
}
