import { useEffect, useState } from "react";
import { Animated, Easing, Platform, Pressable } from "react-native";
import Svg, { Path } from "react-native-svg";

import { haptics } from "@/services/haptics";
import { colors } from "@/styles/tokens";

export type RefreshButtonProps = {
  onPress: () => void;
  /** A request is running: the arrow spins and presses are ignored. */
  busy?: boolean;
  accessibilityLabel: string;
  /** "onNavy" draws a soft light arrow, for the navy header. */
  tone?: "onLight" | "onNavy";
};

const ICON_SIZE = 20;

/**
 * Header action that refreshes the screen's data. The arrow keeps spinning
 * until the request ends, so the press always has a visible answer.
 */
export function RefreshButton({
  onPress,
  busy = false,
  accessibilityLabel,
  tone = "onLight",
}: RefreshButtonProps) {
  // Created once; state rather than a ref, because render reads it.
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!busy) return;
    const spin = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: 800,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    spin.start();
    return () => {
      spin.stop();
      turn.setValue(0);
    };
  }, [busy, turn]);

  const rotate = turn.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // ARIA props, not accessibilityState: react-native-web maps only these
      // to aria-busy, so a screen reader on web also hears the busy state.
      aria-busy={busy}
      aria-disabled={busy}
      disabled={busy}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      hitSlop={10}
      // On the navy header the arrow stands alone: the raised circle shows
      // only under the finger.
      className={
        tone === "onNavy"
          ? "h-10 w-10 items-center justify-center rounded-full active:bg-navy-raised"
          : "items-center justify-center p-1"
      }
    >
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Svg
          width={ICON_SIZE}
          height={ICON_SIZE}
          viewBox="0 0 24 24"
          fill="none"
          stroke={tone === "onNavy" ? colors.navy.muted : colors.brand.DEFAULT}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <Path d="M20 12a8 8 0 1 1-2.34-5.66" />
          <Path d="M20 4v5h-5" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}
