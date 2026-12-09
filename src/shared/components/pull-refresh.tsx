import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  View,
} from "react-native";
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
const SIZE = 40;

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
        strokeWidth={3.6}
        strokeLinecap="round"
        fill="none"
      />
      {/* The windings: thin cuts across the cord. */}
      <Path
        d="M34.12 15 A14 14 0 1 1 22 8"
        stroke={gap}
        strokeWidth={3.8}
        strokeDasharray="1.1 3.1"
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
export function usePullRefresh(refreshing: boolean, onRefresh: () => void) {
  const themed = useThemeColors();
  const [pull] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const scrollY = useRef(0);
  const startY = useRef<number | null>(null);
  const progress = useRef(0);
  const launched = useRef(false);

  const settle = useCallback(
    (toValue: number, duration: number) => {
      progress.current = toValue;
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
      if (launched.current) {
        launched.current = false;
        settle(0, 240);
      }
      return;
    }
    launched.current = true;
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
      scrollY.current = event.nativeEvent.contentOffset.y;
    },
    [],
  );
  const onTouchStart = useCallback((event: GestureResponderEvent) => {
    const { pageY } = event.nativeEvent;
    startY.current =
      scrollY.current <= 0 && Number.isFinite(pageY) ? pageY : null;
  }, []);
  const onTouchMove = useCallback(
    (event: GestureResponderEvent) => {
      if (refreshing || startY.current === null) return;
      const travelled = event.nativeEvent.pageY - startY.current;
      if (!Number.isFinite(travelled)) return;
      progress.current = Math.min(Math.max(travelled / TRAVEL, 0), 1);
      pull.setValue(progress.current);
    },
    [refreshing, pull],
  );
  const onTouchEnd = useCallback(() => {
    const was = startY.current;
    startY.current = null;
    if (refreshing || was === null) return;
    if (progress.current >= 1) {
      // Past the threshold: refresh, the plug stays while it runs.
      launched.current = true;
      haptics.tap();
      onRefresh();
      settle(1, 100);
    } else {
      settle(0, 180);
    }
  }, [refreshing, onRefresh, settle]);

  const scrollProps = {
    scrollEventThrottle: 16,
    onScroll,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel: onTouchEnd,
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

  return { scrollProps, indicator, contentStyle };
}

/** The area a refreshable list fills: the list slides down for the plug. */
export function PullRefreshArea({
  indicator,
  contentStyle,
  children,
}: {
  indicator: ReactNode;
  contentStyle: object;
  children: ReactNode;
}) {
  return (
    <View className="flex-1 overflow-hidden">
      <Animated.View style={[{ flex: 1 }, contentStyle]}>
        {children}
      </Animated.View>
      {indicator}
    </View>
  );
}
