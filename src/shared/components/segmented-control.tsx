import { useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import { haptics } from "@/services/haptics";
import {
  duration,
  easing,
  nativeDriver,
  prefersReducedMotion,
} from "@/shared/motion";

import { useElevation } from "./theme";

export type Segment<K extends string> = {
  key: K;
  label: string;
  /** A count shown after the label. */
  count?: number;
  /** Class of the count's color while the segment is chosen. */
  countTone?: string;
};

type SegmentedControlProps<K extends string> = {
  segments: readonly Segment<K>[];
  value: K;
  onChange: (key: K) => void;
};

const PAD = 4;

/**
 * A row of exclusive choices on a sunken track. The raised marker glides to
 * the chosen one, and only the segment it leaves and the one it reaches
 * change color on the way, like the tab bar.
 */
export function SegmentedControl<K extends string>({
  segments,
  value,
  onChange,
}: SegmentedControlProps<K>) {
  const raised = useElevation("card");
  const [width, setWidth] = useState(0);
  const index = Math.max(
    0,
    segments.findIndex((s) => s.key === value),
  );
  const [mark] = useState(() => new Animated.Value(index));
  const [from, setFrom] = useState(index);
  const [lastIndex, setLastIndex] = useState(index);
  if (index !== lastIndex) {
    setLastIndex(index);
    setFrom(lastIndex);
  }

  useEffect(() => {
    if (prefersReducedMotion()) {
      mark.setValue(index);
      return;
    }
    const motion = Animated.timing(mark, {
      toValue: index,
      duration: duration.select,
      easing: easing.standard,
      useNativeDriver: nativeDriver,
    });
    motion.start();
    return () => motion.stop();
  }, [index, mark]);

  const segmentWidth = width > 0 ? (width - PAD * 2) / segments.length : 0;
  const onSegment = (i: number) =>
    i === index || i === from
      ? mark.interpolate({
          inputRange: [i - 1, i, i + 1],
          outputRange: [0, 1, 0],
          extrapolate: "clamp",
        })
      : 0;

  return (
    <View
      accessibilityRole="tablist"
      className="flex-row rounded-control bg-sunken"
      style={{ padding: PAD }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              top: PAD,
              bottom: PAD,
              left: PAD,
              width: segmentWidth,
              transform: [
                {
                  translateX: mark.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, segmentWidth],
                    extrapolate: "extend",
                  }),
                },
              ],
            },
          ]}
        >
          {/* NativeWind styles plain Views only. */}
          <View className="flex-1 rounded-md bg-surface" style={raised} />
        </Animated.View>
      ) : null}
      {segments.map((segment, i) => {
        const on = segment.key === value;
        const lit = onSegment(i);
        const label = (chosen: boolean) => (
          <>
            <Text
              className={`text-meta ${
                chosen ? "font-semibold text-ink" : "font-medium text-ink-muted"
              }`}
            >
              {segment.label}
            </Text>
            {segment.count === undefined ? null : (
              <Text
                className={`font-semibold text-caption tabular-nums ${
                  chosen ? (segment.countTone ?? "text-ink") : "text-ink-muted"
                }`}
              >
                {segment.count}
              </Text>
            )}
          </>
        );
        return (
          <Pressable
            key={segment.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            // react-native-web maps only the ARIA prop to aria-selected.
            aria-selected={on}
            accessibilityLabel={
              segment.count === undefined
                ? segment.label
                : `${segment.label}: ${segment.count}`
            }
            onPress={() => {
              if (on) return;
              haptics.select();
              onChange(segment.key);
            }}
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2"
          >
            {label(false)}
            <Animated.View
              pointerEvents="none"
              style={{
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                opacity: lit,
              }}
            >
              <View className="flex-1 flex-row items-center justify-center gap-1.5">
                {label(true)}
              </View>
            </Animated.View>
          </Pressable>
        );
      })}
    </View>
  );
}
