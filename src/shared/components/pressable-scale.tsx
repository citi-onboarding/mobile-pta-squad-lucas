import { type ReactNode, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { haptics } from "@/services/haptics";
import { prefersReducedMotion } from "@/shared/motion";

const native = Platform.OS !== "web";

type PressableScaleProps = Omit<PressableProps, "style" | "children"> & {
  children: ReactNode;
  /** Classes of the moving box: the card itself. */
  className?: string;
  /** Layout of the press area in its parent, such as `flex: 1` in a row. */
  style?: StyleProp<ViewStyle>;
  /** The vibration on press; "none" for presses that vibrate elsewhere. */
  feedback?: "tap" | "select" | "none";
};

/**
 * A press that answers at once: the element sinks slightly while held and
 * springs back, with a short vibration on phones.
 *
 * The scale lives on an Animated.View around the Pressable, never inside it:
 * on Android a Pressable whose content sits in an animated child never became
 * the touch responder, so the press was lost (the sign-in button did nothing).
 * The Pressable carries the look, since NativeWind does not style an Animated
 * component.
 */
export function PressableScale({
  children,
  className,
  style,
  feedback = "tap",
  onPressIn,
  onPressOut,
  onPress,
  ...props
}: PressableScaleProps) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (value: number, held: boolean) => {
    // Less motion: the element does not sink.
    if (prefersReducedMotion()) return;
    Animated.spring(scale, {
      toValue: value,
      speed: held ? 50 : 24,
      bounciness: held ? 0 : 6,
      useNativeDriver: native,
    }).start();
  };

  return (
    <Animated.View style={[style, { transform: [{ scale }] }]}>
      <Pressable
        {...props}
        className={`grow ${className ?? ""}`}
        onPressIn={(event) => {
          to(0.97, true);
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          to(1, false);
          onPressOut?.(event);
        }}
        onPress={(event) => {
          if (feedback !== "none") haptics[feedback]();
          onPress?.(event);
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
