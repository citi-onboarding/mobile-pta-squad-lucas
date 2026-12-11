import { useEffect, useState } from "react";
import { Animated, Easing, Platform, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { prefersReducedMotion } from "@/shared/motion";
import { colors } from "@/styles/tokens";

const native = Platform.OS !== "web";

// A smooth cord bent into a ring around (22, 22), with the plug at the top,
// its pins pointing the way the ring turns, and a gap before the cord's tail.
// The cord runs from under the plug (-100°) the long way round to -38°.
const CORD = "M19.57 8.21 A14 14 0 1 0 33.03 13.38";
// The plug's body: round at the back, where the cord goes in, square in front.
const BODY =
  "M21.5 4.5 H24 Q25 4.5 25 5.5 V10.5 Q25 11.5 24 11.5 H21.5 A3.5 3.5 0 0 1 21.5 4.5 Z";
const PINS = "M24.8 6.2 H28.6 M24.8 9.8 H28.6";

/** The plug and its cord as a ring, still. `size` is its width and height. */
export function PlugRing({
  size = 44,
  color = colors.amber.DEFAULT,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 44 44">
      <Path
        d={CORD}
        stroke={color}
        strokeWidth={3.4}
        strokeLinecap="round"
        fill="none"
      />
      <Path d={BODY} fill={color} />
      <Path
        d={PINS}
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

/**
 * The app's loading indicator: the plug ring turning on its own. With less
 * motion it stands still. Accessibility props go on the wrapping view.
 */
export function PlugSpinner({
  size = 24,
  color,
  testID,
  accessibilityLabel,
}: {
  size?: number;
  color?: string;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const [spin] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (prefersReducedMotion()) return;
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
  }, [spin]);

  return (
    <View
      testID={testID}
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? "progressbar" : undefined}
      style={{ width: size, height: size }}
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
        <PlugRing size={size} color={color} />
      </Animated.View>
    </View>
  );
}
