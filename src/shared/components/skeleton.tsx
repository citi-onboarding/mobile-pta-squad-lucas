import { useEffect } from "react";
import { Animated, Easing, Platform } from "react-native";

import { radius } from "@/styles/tokens";

import { useThemeColors } from "./theme";

const native = Platform.OS !== "web";

// One clock for every placeholder on screen, so they pulse together.
const pulse = new Animated.Value(0.55);
let users = 0;
let loop: Animated.CompositeAnimation | null = null;

/** A grey block that breathes where content is still loading. */
export function Skeleton({
  width,
  height,
  rounded = radius.md,
}: {
  width: number | `${number}%`;
  height: number;
  rounded?: string;
}) {
  const themed = useThemeColors();
  useEffect(() => {
    users += 1;
    if (users === 1) {
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 700,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: native,
          }),
          Animated.timing(pulse, {
            toValue: 0.55,
            duration: 700,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: native,
          }),
        ]),
      );
      loop.start();
    }
    return () => {
      users -= 1;
      if (users === 0) loop?.stop();
    };
  }, []);

  return (
    <Animated.View
      style={{
        width,
        height,
        opacity: pulse,
        borderRadius: Number.parseFloat(rounded),
        backgroundColor: themed.line.DEFAULT,
      }}
    />
  );
}
