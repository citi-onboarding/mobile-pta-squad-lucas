import { router, useFocusEffect, useIsFocused, usePathname } from "expo-router";
import {
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";

import {
  getSessionGate,
  isPrivacyCoverUp,
  onPrivacyCoverChange,
  onSessionGateChange,
} from "@/services/session";
import { setStatusIcons, setSystemButtons } from "@/services/system-bars";
import {
  duration,
  easing,
  nativeDriver,
  prefersReducedMotion,
} from "@/shared/motion";

import {
  ANYONE,
  FrameContext,
  type FrameProps,
  OverlayContext,
  type Publish,
} from "./frame/context";
import { FrameHeader } from "./frame/frame-header";
import { FrameTabBar } from "./frame/frame-tab-bar";
import { useChangeProgress } from "./frame/progress";
import { enterTab, resetTabs, tabIndex } from "./frame/tabs";
import { ThemeProvider, ThemeScope, useTheme } from "./theme";

export type { AppTab } from "./frame/tabs";

type AppShellProps = FrameProps & { children: ReactNode };

// How far the content of a tab slides in from the side it comes from.
const SLIDE = 24;

/** The widest the signed-in app gets, in points. */
export const FRAME_MAX_WIDTH = 600;
const fill = { flex: 1 } as const;
const column = {
  flex: 1,
  width: "100%",
  maxWidth: FRAME_MAX_WIDTH,
  alignSelf: "center",
} as const;

/**
 * The change of tab, for the tab navigator. Only the content inside the light
 * sheet changes: the header and the tab bar belong to AppFrame, outside the
 * navigator, so they never leave the screen. The screen coming in fades in on
 * top of the one going out, which stays opaque underneath until the new one
 * covers it; when a platform drops the old screen early (Android), what shows
 * through is the light sheet, never the navy background.
 *
 * `progress` goes from ±1 (off screen) to 0 (on screen).
 */
export const tabCrossFade = {
  transitionSpec: {
    animation: "timing" as const,
    config: { duration: duration.tabFade, easing: Easing.linear },
  },
  // Transparent: the sheet behind (AppFrame) shows, in the theme's color.
  sceneStyle: { backgroundColor: "transparent" },
  sceneStyleInterpolator: ({
    current,
  }: {
    current: { progress: Animated.AnimatedInterpolation<number> };
  }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({
        // Eased by hand: quick at first, settling as it reaches full.
        inputRange: [-1, -0.85, -0.7, -0.5, 0.5, 0.7, 0.85, 1],
        outputRange: [0, 0.55, 0.85, 1, 1, 0.85, 0.55, 0],
        extrapolate: "clamp",
      }),
    },
  }),
};

/**
 * The signed-in frame, mounted once around the navigator: a navy header with
 * the greeting and the screen title, the screens on a light sheet with
 * rounded top corners (the portal's frame), and the tab bar. The focused
 * screen tells it what to show through AppShell. With no screen asking for
 * it (sign-in, session check), the navigator fills the window alone.
 */
export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <FrameBody>{children}</FrameBody>
    </ThemeProvider>
  );
}

function FrameBody({ children }: { children: ReactNode }) {
  const [published, setFrame] = useState<{
    owner: object;
    props: FrameProps;
  } | null>(null);

  // While the session is not confirmed (checking, locked, signed out) no tab
  // shows anything: the frame is drawn for nobody and the app goes to Início,
  // where the lock screen or the sign-in is.
  const gate = useSyncExternalStore(onSessionGateChange, getSessionGate);
  const frame = gate === "open" ? published : null;
  const pathname = usePathname();
  useEffect(() => {
    if (gate === "open") return;
    if (pathname === "/") return;
    resetTabs();
    router.navigate("/");
  }, [gate, pathname]);

  const publish = useCallback<Publish>((owner, props) => {
    setFrame((current) => {
      if (props) return { owner, props };
      return owner === ANYONE || current?.owner === owner ? null : current;
    });
  }, []);

  const [overlay, setOverlay] = useState<ReactNode>(null);
  // Out of the foreground with the fingerprint unlock on: an opaque cover
  // over everything, and the content out of reach of screen readers.
  const covered = useSyncExternalStore(onPrivacyCoverChange, isPrivacyCoverUp);

  const on = frame !== null;
  const { theme } = useTheme();
  // The Android system buttons follow what is behind them: the theme's tab
  // bar when signed in, the light sign-in otherwise.
  useEffect(() => {
    setSystemButtons(on ? theme : "light");
  }, [on, theme]);
  // The clock and battery sit over navy everywhere: light icons.
  useEffect(() => {
    setStatusIcons();
  }, [on, theme]);
  // Header and bar fade in when the frame appears; under the sign-in flash
  // they are in place at once, and the flash fading out reveals them.
  const appear = useChangeProgress(
    on ? "on" : "off",
    overlay ? 0 : duration.frame,
  );

  return (
    <FrameContext.Provider value={publish}>
      <OverlayContext.Provider value={setOverlay}>
        {/* The chosen theme applies to the signed-in screens; the sign-in and
          the session check stay light. */}
        <ThemeScope
          theme={on ? undefined : "light"}
          fade={on}
          className="flex-1 bg-frame"
        >
          {/* Signed in, the app is a phone-wide column: on a tablet or the
              web it stays centered instead of stretching. Always mounted, so
              the navigator never remounts. */}
          <View
            style={on ? column : fill}
            accessibilityElementsHidden={covered}
            importantForAccessibility={covered ? "no-hide-descendants" : "auto"}
            aria-hidden={covered}
          >
            {frame ? (
              <Animated.View style={{ opacity: appear }}>
                <FrameHeader
                  title={frame.props.title}
                  active={frame.props.active}
                  action={frame.props.action}
                />
              </Animated.View>
            ) : null}
            {/* The same View in both states, so the navigator never remounts. */}
            <View
              className={
                on
                  ? "-mt-1 flex-1 overflow-hidden rounded-t-sheet bg-background"
                  : "flex-1"
              }
            >
              {children}
            </View>
            {frame ? (
              <Animated.View style={{ opacity: appear }}>
                <FrameTabBar active={frame.props.active} />
              </Animated.View>
            ) : null}
          </View>
          {overlay ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {overlay}
            </View>
          ) : null}
          {covered ? (
            <View
              testID="privacy-cover"
              className="bg-frame"
              style={StyleSheet.absoluteFill}
            />
          ) : null}
        </ThemeScope>
      </OverlayContext.Provider>
    </FrameContext.Provider>
  );
}

/**
 * Shows its children above the whole frame, header and tab bar included, in
 * window coordinates: the sign-in flash covers the screen while the frame
 * appears under it. Outside a frame it renders in place.
 */
export function FrameOverlay({ children }: { children: ReactNode }) {
  const place = useContext(OverlayContext);
  useLayoutEffect(() => {
    place?.(children);
  }, [place, children]);
  useLayoutEffect(() => () => place?.(null), [place]);
  return place ? null : children;
}

/**
 * The content settling in as its screen fades in: it slides a little from the
 * side of the tab it comes from. Opacity is the navigator's (tabCrossFade).
 */
function useContentEnter(index: number) {
  const [enter] = useState(() => new Animated.Value(1));
  const [side] = useState(() => new Animated.Value(0));

  useFocusEffect(
    useCallback(() => {
      const from = enterTab(index);
      if (from === index || prefersReducedMotion()) {
        enter.setValue(1);
        return;
      }
      side.setValue(Math.sign(index - from));
      enter.setValue(0);
      const motion = Animated.timing(enter, {
        toValue: 1,
        duration: duration.tabContent,
        easing: easing.enter,
        useNativeDriver: nativeDriver,
      });
      motion.start();
      return () => motion.stop();
    }, [index, enter, side]),
  );

  return { enter, side };
}

/**
 * A signed-in screen: tells AppFrame its title, header action and active tab
 * while it is focused, and renders its content on the sheet.
 */
export function AppShell({ title, active, action, children }: AppShellProps) {
  const publish = useContext(FrameContext);
  const [owner] = useState(() => ({}));
  const focused = useIsFocused();
  const { enter, side } = useContentEnter(tabIndex(active));
  // Closed (checking, locked, signed out): the content goes in the same render,
  // not after the way to Início, and screen readers lose it too.
  const hidden =
    useSyncExternalStore(onSessionGateChange, getSessionGate) === "closed";

  // Every render while focused: the action (a refresh button) changes as the
  // screen loads. The frame does not re-render this screen, so no loop.
  useEffect(() => {
    if (focused) publish?.(owner, { title, active, action });
  });
  // Leaving (sign-out unmounts the home) takes the frame away with it.
  useEffect(() => () => publish?.(owner, null), [publish, owner]);
  // So does losing the focus: a tab that re-renders while the session ends
  // must not leave its header over the sign-in. On a tab change the new tab
  // publishes in the same commit, so the header never blinks.
  useFocusEffect(
    useCallback(() => () => publish?.(owner, null), [publish, owner]),
  );

  // A tab out of sight stays mounted:
  // on web the navigator hides it from screen readers, and `inert` also
  // takes its buttons out of the keyboard order.
  const box = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const node = box.current as unknown as { inert?: boolean } | null;
    if (node) node.inert = !focused;
  }, [focused]);

  return (
    <Animated.View
      ref={box}
      style={{
        flex: 1,
        transform: [
          {
            translateX: Animated.multiply(
              side,
              enter.interpolate({
                inputRange: [0, 1],
                outputRange: [SLIDE, 0],
              }),
            ),
          },
        ],
      }}
    >
      {/* The sheet's color, from the theme: covers whatever the screen
          sits on. */}
      <View className="flex-1 bg-background">
        <View
          style={{ flex: 1, opacity: hidden ? 0 : 1 }}
          pointerEvents={hidden ? "none" : "auto"}
          accessibilityElementsHidden={hidden}
          importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
          aria-hidden={hidden}
        >
          {children}
        </View>
      </View>
    </Animated.View>
  );
}
