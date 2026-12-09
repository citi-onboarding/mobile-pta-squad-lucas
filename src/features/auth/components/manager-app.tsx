import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";

import { useManagerSession } from "../hooks/use-manager-session";
import { messages } from "../messages";

import { Home, type HomeContent } from "./home";
import { SignInForm } from "./sign-in-form";

export type ManagerAppProps = {
  renderSummary?: (context: {
    credential: string;
    onUnauthorized: () => void;
    renderHome: (content: HomeContent) => ReactNode;
  }) => ReactNode;
};

export function ManagerApp({ renderSummary }: ManagerAppProps) {
  const { state, signingIn, signIn, signOut, retry, expireSession } =
    useManagerSession();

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
    const renderHome = (content: HomeContent = {}) => (
      <Home
        name={state.user.name}
        verifyError={state.verifyError}
        verifying={state.verifying ?? false}
        signingOut={state.signingOut ?? false}
        onRetry={retry}
        onSignOut={signOut}
        {...content}
      />
    );
    return renderSummary
      ? renderSummary({
          credential: state.credential,
          onUnauthorized: expireSession,
          renderHome,
        })
      : renderHome();
  }

  return (
    <SignInForm notice={state.notice} pending={signingIn} onSubmit={signIn} />
  );
}
