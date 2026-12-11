import { useEffect, useState } from "react";
import { Animated } from "react-native";

import { duration, easing, timed } from "@/shared/motion";
import { colors } from "@/styles/tokens";

import { useSelectedTheme, useThemeColors } from "./theme";

/**
 * The amber track and white knob of the profile card's switches. Purely
 * visual: the row around it carries the role, the label and the state.
 */
export function SwitchTrack({ on }: { on: boolean }) {
  const dark = useSelectedTheme() === "dark";
  const themedColors = useThemeColors();
  const [knob] = useState(() => new Animated.Value(on ? 1 : 0));

  useEffect(() => {
    const motion = Animated.timing(knob, {
      toValue: on ? 1 : 0,
      duration: timed(duration.select),
      easing: easing.standard,
      useNativeDriver: false,
    });
    motion.start();
    return () => motion.stop();
  }, [on, knob]);

  return (
    <Animated.View
      style={{
        width: 38,
        height: 22,
        borderRadius: 11,
        padding: 2,
        backgroundColor: knob.interpolate({
          inputRange: [0, 1],
          outputRange: [
            dark ? themedColors.ink.muted : colors.navy.muted,
            colors.amber.DEFAULT,
          ],
        }),
      }}
    >
      <Animated.View
        style={{
          width: 18,
          height: 18,
          borderRadius: 9,
          backgroundColor: colors.surface,
          transform: [
            {
              translateX: knob.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 16],
              }),
            },
          ],
        }}
      />
    </Animated.View>
  );
}
