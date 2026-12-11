import { Animated, StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { colors } from "@/styles/tokens";

export type ContactPoint = { x: number; y: number };

// The gradient is drawn small and scaled up: a full-screen SVG would be a
// large bitmap on Android, and the soft edge does not need the resolution.
const SIZE = 240;

type ConnectionCoverProps = {
  point: ContactPoint;
  /** 0 before the contact, 1 once the circle covers the screen. */
  grow: Animated.Value;
  /** 1 while it covers, 0 once it has faded over the destination. */
  shown: Animated.Value;
};

/**
 * The web portal's flash: a light circle grows from the contact until it
 * covers the screen in the tone of the panel, then fades over the destination.
 * It is mounted before the contact and moved only by animated values, so the
 * flash starts on the frame of the contact.
 */
export function ConnectionCover({ point, grow, shown }: ConnectionCoverProps) {
  const { width, height } = useWindowDimensions();
  // Large enough for the opaque part to cover the screen from the contact.
  const radius =
    Math.hypot(
      Math.max(point.x, width - point.x),
      Math.max(point.y, height - point.y),
    ) * 1.75;
  const fullScale = (2 * radius) / SIZE;

  return (
    <View
      testID="connection-flash"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>
        <Animated.View
          style={{
            position: "absolute",
            left: point.x - SIZE / 2,
            top: point.y - SIZE / 2,
            width: SIZE,
            height: SIZE,
            opacity: grow.interpolate({
              inputRange: [0, 0.35, 1],
              outputRange: [0, 1, 1],
            }),
            transform: [
              {
                scale: grow.interpolate({
                  inputRange: [0, 0.35, 1],
                  outputRange: [0.02 * fullScale, 0.22 * fullScale, fullScale],
                }),
              },
            ],
          }}
        >
          <Svg width={SIZE} height={SIZE}>
            <Defs>
              <RadialGradient id="flash" cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={colors.surface} />
                <Stop offset="0.58" stopColor={colors.background} />
                <Stop
                  offset="1"
                  stopColor={colors.background}
                  stopOpacity={0}
                />
              </RadialGradient>
            </Defs>
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={SIZE / 2}
              fill="url(#flash)"
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
