import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  RefreshControl,
  View,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";

import { haptics } from "@/services/haptics";
import { prefersReducedMotion } from "@/shared/motion";
import { colors } from "@/styles/tokens";

import { useThemeColors } from "./theme";

const SIZE = 34;
// How far the finger travels for the plug to arrive, in points.
const TRAVEL = 70;
const native = Platform.OS !== "web";

/** An amber plug, pointing up: two prongs, the body and the cord. */
function Plug() {
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 24 24">
      <Rect
        x={8}
        y={1.5}
        width={2.2}
        height={6}
        rx={1.1}
        fill={colors.amber.DEFAULT}
      />
      <Rect
        x={13.8}
        y={1.5}
        width={2.2}
        height={6}
        rx={1.1}
        fill={colors.amber.DEFAULT}
      />
      <Rect
        x={5.5}
        y={7}
        width={13}
        height={8.5}
        rx={3.2}
        fill={colors.amber.DEFAULT}
      />
      <Path
        d="M12 15.5 V18.5 A3 3 0 0 1 9 21.5 H7.5"
        stroke={colors.amber.DEFAULT}
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/**
 * Pull to refresh with a plug in place of the system spinner: the plug comes
 * down with the finger and spins while the list refreshes. The system's own
 * indicator stays, but out of sight, so the pull still triggers `onRefresh`.
 *
 * Use `scrollProps` on the `ScrollView` and render `indicator` next to it,
 * inside a container that fills the same area.
 */
export function usePullRefresh(refreshing: boolean, onRefresh: () => void) {
  const themed = useThemeColors();
  const [pull] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const scrollY = useRef(0);
  const startY = useRef<number | null>(null);

  // The plug rests in view while refreshing, and goes away after.
  useEffect(() => {
    if (!refreshing) {
      startY.current = null;
      Animated.timing(pull, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.ease),
        useNativeDriver: native,
      }).start();
      return;
    }
    pull.setValue(1);
    if (prefersReducedMotion()) return;
    spin.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 900,
        easing: Easing.linear,
        useNativeDriver: native,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [refreshing, pull, spin]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollY.current = event.nativeEvent.contentOffset.y;
    },
    [],
  );
  const onTouchStart = useCallback((event: GestureResponderEvent) => {
    startY.current = scrollY.current <= 0 ? event.nativeEvent.pageY : null;
  }, []);
  const onTouchMove = useCallback(
    (event: GestureResponderEvent) => {
      if (refreshing || startY.current === null) return;
      const travelled = event.nativeEvent.pageY - startY.current;
      pull.setValue(Math.min(Math.max(travelled / TRAVEL, 0), 1));
    },
    [refreshing, pull],
  );
  const onTouchEnd = useCallback(() => {
    startY.current = null;
    if (!refreshing) {
      Animated.timing(pull, {
        toValue: 0,
        duration: 160,
        useNativeDriver: native,
      }).start();
    }
  }, [refreshing, pull]);

  const scrollProps = {
    scrollEventThrottle: 16,
    onScroll,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel: onTouchEnd,
    refreshControl: (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={() => {
          haptics.tap();
          onRefresh();
        }}
        // Out of sight: the plug is the indicator.
        colors={["transparent"]}
        progressBackgroundColor="transparent"
        tintColor="transparent"
        progressViewOffset={-120}
      />
    ),
  };

  const indicator = (
    <Animated.View
      testID="refresh-plug"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: "absolute",
        top: 8,
        alignSelf: "center",
        width: SIZE + 14,
        height: SIZE + 14,
        borderRadius: (SIZE + 14) / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: themed.surface,
        opacity: pull,
        transform: [
          {
            translateY: pull.interpolate({
              inputRange: [0, 1],
              outputRange: [-48, 6],
            }),
          },
          {
            scale: pull.interpolate({
              inputRange: [0, 1],
              outputRange: [0.6, 1],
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
        <Plug />
      </Animated.View>
    </Animated.View>
  );

  return { scrollProps, indicator };
}

/** The area a refreshable list fills, with the plug on top of it. */
export function PullRefreshArea({
  indicator,
  children,
}: {
  indicator: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View className="flex-1">
      {children}
      {indicator}
    </View>
  );
}
