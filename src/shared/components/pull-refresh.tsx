import { type ReactNode, useCallback, useEffect, useState } from "react";
import {
  Animated,
  Easing,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { Path, Rect } from "react-native-svg";

import { haptics } from "@/services/haptics";
import { prefersReducedMotion } from "@/shared/motion";
import { colors } from "@/styles/tokens";

import { useThemeColors } from "./theme";

const native = Platform.OS !== "web";
// How far the finger travels for the plug to arrive and the list to refresh.
const TRAVEL = 80;
// How far the list goes down to make room for the plug.
const ROOM = 64;
const SIZE = 44;

/**
 * The plug as a spinner: a coiled cord bent into a ring, with the plug at its
 * head. `gap` is the color of the surface under it, which cuts the windings.
 */
function CoiledPlug({ gap }: { gap: string }) {
  const amber = colors.amber.DEFAULT;
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 44 44">
      {/* The cord, from its tail round to the plug at the top. */}
      <Path
        d="M34.12 15 A14 14 0 1 1 22 8"
        stroke={amber}
        strokeWidth={4.2}
        strokeLinecap="round"
        fill="none"
      />
      {/* The windings: thin cuts across the cord. */}
      <Path
        d="M34.12 15 A14 14 0 1 1 22 8"
        stroke={gap}
        strokeWidth={4.4}
        strokeDasharray="0.7 1.5"
        fill="none"
      />
      {/* The plug, pointing the way the ring turns. */}
      <Rect x={20.5} y={4.8} width={7.5} height={6.4} rx={1.8} fill={amber} />
      <Rect x={28} y={5.9} width={5.2} height={1.6} rx={0.8} fill={amber} />
      <Rect x={28} y={8.5} width={5.2} height={1.6} rx={0.8} fill={amber} />
    </Svg>
  );
}

/**
 * Pull to refresh with the plug as its only indicator: the plug comes down
 * with the finger and the list follows it; past the threshold, letting go
 * refreshes, and the plug spins while the list does. No system spinner.
 *
 * Put `scrollProps` on the `ScrollView` and wrap it in `PullRefreshArea` with
 * the `indicator` and `contentStyle` this returns.
 */
export function usePullRefresh(
  refreshing: boolean,
  onRefresh: () => void,
  enabled = true,
) {
  const themed = useThemeColors();
  const [pull] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  // Only a list at its top can be pulled; one scrolled down just scrolls.
  const [atTop, setAtTop] = useState(true);

  const settle = useCallback(
    (toValue: number, duration: number) => {
      // JS-driven: the finger moves `pull` directly, frame by frame.
      Animated.timing(pull, {
        toValue,
        duration,
        easing: Easing.out(Easing.ease),
        useNativeDriver: false,
      }).start();
    },
    [pull],
  );

  useEffect(() => {
    if (!refreshing) {
      settle(0, 240);
      return;
    }
    settle(1, 120);
    if (prefersReducedMotion()) return;
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1000,
        easing: Easing.linear,
        useNativeDriver: native,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [refreshing, pull, spin, settle]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const top = event.nativeEvent.contentOffset.y <= 0;
      setAtTop((was) => (was === top ? was : top));
    },
    [],
  );

  const onPanUpdate = useCallback(
    (event: { translationY: number }) => {
      pull.setValue(Math.min(Math.max(event.translationY / TRAVEL, 0), 1));
    },
    [pull],
  );
  const onPanEnd = useCallback(
    (event: { translationY: number }, success: boolean) => {
      if (success && event.translationY >= TRAVEL) {
        // Past the threshold: refresh; the plug stays while it runs.
        haptics.tap();
        onRefresh();
        settle(1, 100);
      } else {
        settle(0, 180);
      }
    },
    [onRefresh, settle],
  );

  // The gesture handler's pan, not touch events: on Android the scroll view
  // takes over a vertical drag and cancels the touches the JS side sees.
  const gesture = Gesture.Pan()
    .withTestId("pull-refresh")
    .runOnJS(true)
    .enabled(enabled && atTop && !refreshing)
    // Down only: an upward drag is the list scrolling.
    .activeOffsetY(8)
    .failOffsetY(-8)
    .onUpdate(onPanUpdate)
    .onEnd(onPanEnd);

  const scrollProps = {
    scrollEventThrottle: 16,
    onScroll,
    // The plug is the overscroll: no system bounce or glow competing with it.
    bounces: false,
    overScrollMode: "never" as const,
  };

  const contentStyle = {
    transform: [
      {
        translateY: pull.interpolate({
          inputRange: [0, 1],
          outputRange: [0, ROOM],
        }),
      },
    ],
  };

  const indicator = (
    <Animated.View
      testID="refresh-plug"
      aria-busy={refreshing}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        top: 10,
        alignSelf: "center",
        opacity: pull.interpolate({
          inputRange: [0, 0.25, 1],
          outputRange: [0, 0.6, 1],
        }),
        transform: [
          {
            translateY: pull.interpolate({
              inputRange: [0, 1],
              outputRange: [-ROOM / 2, 0],
            }),
          },
          {
            scale: pull.interpolate({
              inputRange: [0, 1],
              outputRange: [0.5, 1],
            }),
          },
          // The ring turns as the finger pulls, then spins on its own.
          {
            rotate: pull.interpolate({
              inputRange: [0, 1],
              outputRange: ["0deg", "270deg"],
            }),
          },
        ],
      }}
    >
      <Animated.View
        style={{
          transform: [
            {
              rotate: spin.interpolate({
                inputRange: [0, 1],
                outputRange: ["0deg", "360deg"],
              }),
            },
          ],
        }}
      >
        <CoiledPlug gap={themed.background} />
      </Animated.View>
    </Animated.View>
  );

  return { scrollProps, gesture, indicator, contentStyle };
}

/** The area a refreshable list fills: the list slides down for the plug. */
export function PullRefreshArea({
  gesture,
  indicator,
  contentStyle,
  children,
}: {
  gesture: ReturnType<typeof usePullRefresh>["gesture"];
  indicator: ReactNode;
  contentStyle: object;
  children: ReactNode;
}) {
  return (
    <GestureDetector gesture={gesture}>
      <View className="flex-1 overflow-hidden">
        <Animated.View style={[{ flex: 1 }, contentStyle]}>
          {children}
        </Animated.View>
        {indicator}
      </View>
    </GestureDetector>
  );
}
