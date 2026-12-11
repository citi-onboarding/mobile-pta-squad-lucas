import { type ReactNode, useCallback, useEffect, useState } from "react";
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

const noop = () => undefined;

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
  const { state, signingIn, signIn, retry, unlock, unlocking, switchAccount } =
    useManagerSession();
  // The reader opens by itself when the lock screen appears, except right
  // after "Sair", where it waits for the button.
  const askNow = state.status === "locked" && state.askNow;
  useEffect(() => {
    if (askNow) void unlock();
  }, [askNow, unlock]);

  // A sign-in or a fingerprint that just succeeded plays the plug connection
  // before the home.
  const [lastStatus, setLastStatus] = useState(state.status);
  const [connecting, setConnecting] = useState(false);
  // The fingerprint's connection keeps the lock card instead of the fields.
  const [fromLock, setFromLock] = useState(false);
  if (state.status !== lastStatus) {
    setLastStatus(state.status);
    if (
      (lastStatus === "signedOut" || lastStatus === "locked") &&
      state.status === "signedIn"
    ) {
      setConnecting(true);
      setFromLock(lastStatus === "locked");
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
        locked={
          fromLock
            ? {
                name: state.status === "signedIn" ? state.user.name : "",
                unlocking: true,
                onUnlock: noop,
                onOtherAccount: noop,
              }
            : undefined
        }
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

  // The lock screen is the same sign-in element: the scene stays mounted, so
  // the plug connects right where the fingerprint was read.
  if (state.status === "locked") {
    return (
      <SignInForm
        notice={null}
        pending={unlocking}
        onSubmit={() => undefined}
        onArm={onArm}
        onContact={onContact}
        onConnected={onReveal}
        locked={{
          name: state.user.name,
          unlocking,
          onUnlock: () => void unlock(),
          onOtherAccount: () => void switchAccount(),
        }}
      />
    );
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
