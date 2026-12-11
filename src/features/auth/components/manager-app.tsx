import { type ReactNode, useCallback, useState } from "react";
import { Animated, Easing, Platform, View } from "react-native";

import { haptics } from "@/services/haptics";
import { FrameOverlay, PlugSpinner } from "@/shared/components";

import { useManagerSession } from "../hooks/use-manager-session";
import { messages } from "../messages";

import { ConnectionCover, type ContactPoint } from "./connection-cover";
import { Home, type HomeContent } from "./home";
import { SignInForm } from "./sign-in-form";

const native = Platform.OS !== "web";

export type ManagerAppProps = {
  renderSummary?: (context: {
    renderHome: (content: HomeContent) => ReactNode;
  }) => ReactNode;
};

export function ManagerApp({ renderSummary }: ManagerAppProps) {
  // The web's flash: mounted when the connection starts, grown at the contact
  // and faded over the home once the home is in place under it.
  const [cover, setCover] = useState<ContactPoint | null>(null);
  const [grow] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(1));

  const flash = useCallback(() => {
    haptics.success();
    Animated.timing(grow, {
      toValue: 1,
      duration: 80,
      easing: Easing.bezier(0.3, 0.6, 0.3, 1),
      useNativeDriver: native,
    }).start();
  }, [grow]);

  const reveal = useCallback(() => {
    Animated.timing(shown, {
      toValue: 0,
      duration: 330,
      easing: Easing.bezier(0.45, 0, 0.4, 1),
      useNativeDriver: native,
    }).start(() => {
      setCover(null);
      grow.setValue(0);
      shown.setValue(1);
    });
  }, [grow, shown]);

  return (
    <View className="flex-1">
      <ManagerScreens
        renderSummary={renderSummary}
        onArm={setCover}
        onContact={flash}
        onReveal={reveal}
      />
      {/* Above the whole frame: the header and the tab bar appear under it. */}
      {cover ? (
        <FrameOverlay>
          <ConnectionCover point={cover} grow={grow} shown={shown} />
        </FrameOverlay>
      ) : null}
    </View>
  );
}

type ManagerScreensProps = Pick<ManagerAppProps, "renderSummary"> & {
  onArm: (point: ContactPoint) => void;
  onContact: () => void;
  onReveal: () => void;
};

function ManagerScreens({
  renderSummary,
  onArm,
  onContact,
  onReveal,
}: ManagerScreensProps) {
  const { state, signingIn, signIn, retry } = useManagerSession();

  // A sign-in that just succeeded plays the plug connection before the home.
  const [lastStatus, setLastStatus] = useState(state.status);
  const [connecting, setConnecting] = useState(false);
  if (state.status !== lastStatus) {
    setLastStatus(state.status);
    if (lastStatus === "signedOut" && state.status === "signedIn") {
      setConnecting(true);
    }
  }
  const connected = useCallback(() => {
    setConnecting(false);
    onReveal();
  }, [onReveal]);

  // The same element, at the same place, as the plain sign-in below: the scene
  // is not remounted when the session is accepted.
  if (connecting) {
    return (
      <SignInForm
        notice={null}
        pending
        onSubmit={() => undefined}
        connecting
        onArm={onArm}
        onContact={onContact}
        onConnected={connected}
      />
    );
  }

  if (state.status === "checking") {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <PlugSpinner size={44} accessibilityLabel={messages.checking} />
      </View>
    );
  }

  if (state.status === "signedIn") {
    const renderHome = (content: HomeContent = {}) => (
      <Home
        verifyError={state.verifyError}
        verifying={state.verifying ?? false}
        signingOut={state.signingOut ?? false}
        onRetry={retry}
        {...content}
      />
    );
    return renderSummary ? renderSummary({ renderHome }) : renderHome();
  }

  return (
    <SignInForm
      notice={state.notice}
      pending={signingIn}
      onSubmit={signIn}
      onArm={onArm}
      onContact={onContact}
      onConnected={onReveal}
    />
  );
}
