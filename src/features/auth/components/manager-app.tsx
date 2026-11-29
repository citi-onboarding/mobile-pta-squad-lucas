import { ActivityIndicator, View } from "react-native";

import { useManagerSession } from "../hooks/use-manager-session";
import { messages } from "../messages";

import { Home } from "./home";
import { SignInForm } from "./sign-in-form";

export function ManagerApp() {
  const { state, signingIn, signIn, signOut, retry } = useManagerSession();

  if (state.status === "checking") {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator
          accessible
          accessibilityLabel={messages.checking}
          accessibilityRole="progressbar"
        />
      </View>
    );
  }

  if (state.status === "signedIn") {
    return (
      <Home
        name={state.user.name}
        verifyError={state.verifyError}
        verifying={state.verifying ?? false}
        signingOut={state.signingOut ?? false}
        onRetry={retry}
        onSignOut={signOut}
      />
    );
  }

  return (
    <SignInForm notice={state.notice} pending={signingIn} onSubmit={signIn} />
  );
}
