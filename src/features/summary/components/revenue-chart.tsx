import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { haptics } from "@/services/haptics";
import { useTheme, useThemeColors } from "@/shared/components";
import { duration, easing, timed } from "@/shared/motion";
import { formatMoney } from "@/shared/utils";
import { colors } from "@/styles/tokens";

import { useBarFill } from "../hooks/use-intro";
import { messages } from "../messages";
import { formatShortWeekRange } from "../utils/format";

export type ChartWeek = {
  weekStart: string;
  weekEnd: string;
  /** `null` when the week could not be loaded. */
  totalCents: number | null;
  /** The week still running. */
  running: boolean;
};

type RevenueChartProps = {
  /** Oldest first; the last one is the running week. */
  weeks: ChartWeek[];
  /** The week the card shows. */
  selectedStart: string;
  /** The history is still on its way: quiet placeholder bars. */
  loading: boolean;
  /** The card's entrance plays here: the bars grow. */
  entrance: boolean;
};

const BAR_AREA = 60;
// Wide enough for "30/11 a 06/12 · R$ 1.234.567,89" in one line (RN-13 cents).
const BALLOON_WIDTH = 216;
const BALLOON_HEIGHT = 26;
const HIDE_AFTER_MS = 1200;
const GAP = 6;

const dayMonth = (day: string) => day.slice(5).split("-").reverse().join("/");

/** Heights of the placeholder bars, as shares of the area. */
const SKELETON = [0.45, 0.6, 0.38, 0.7, 0.52, 0.64, 0.42, 0.56];

/**
 * The revenue of the last 8 weeks as bars inside the revenue card. The scale
 * starts at zero. The bars are the theme's bar color (navy on the light card)
 * and the week the card shows is amber; the running week is named "Atual"
 * under the axis.
 *
 * Sliding a finger along it names the week under it and its total, with a tap
 * of vibration at each bar; letting go fades the reading away. The slide only
 * takes over a horizontal move, so scrolling the home and pulling to refresh
 * still work from here.
 */
export function RevenueChart({
  weeks,
  selectedStart,
  loading,
  entrance,
}: RevenueChartProps) {
  const [width, setWidth] = useState(0);
  const count = weeks.length;
  const max = Math.max(1, ...weeks.map((week) => week.totalCents ?? 0));
  const { active, pick, release } = useReading(width, count);
  const dark = useTheme().theme === "dark";
  const rest = useThemeColors().bar;

  const slide = Gesture.Pan()
    .withTestId("revenue-chart-slide")
    .runOnJS(true)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onStart((event) => pick(event.x))
    .onUpdate((event) => pick(event.x))
    .onFinalize((_event, success) => {
      if (success) release();
    });
  const tap = Gesture.Tap()
    .withTestId("revenue-chart-tap")
    .runOnJS(true)
    .onEnd((event, success) => {
      if (!success) return;
      pick(event.x);
      release();
    });
  const gesture = Gesture.Race(slide, tap);

  const label = messages.chartSummary(
    weeks
      .map((week) =>
        messages.chartWeek(
          formatShortWeekRange(week.weekStart, week.weekEnd),
          week.totalCents === null
            ? messages.chartNoData
            : formatMoney(week.totalCents),
          week.running,
        ),
      )
      .join("; "),
  );

  const slot = count > 0 && width > 0 ? width / count : 0;
  const reading = active === null ? null : weeks[active];
  const balloonLeft =
    active === null
      ? 0
      : Math.min(
          Math.max(0, slot * (active + 0.5) - BALLOON_WIDTH / 2),
          Math.max(0, width - BALLOON_WIDTH),
        );
  const first = weeks[0];
  const last = weeks[count - 1];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="gap-1.5"
    >
      <GestureDetector gesture={gesture}>
        <View
          testID="revenue-chart-area"
          collapsable={false}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          <View
            className="flex-row items-end"
            style={{ height: BAR_AREA, gap: GAP }}
          >
            {loading
              ? SKELETON.map((share, i) => (
                  <View
                    key={i}
                    className={`flex-1 rounded-sm ${dark ? "bg-navy-raised" : "bg-sunken"}`}
                    style={{ height: BAR_AREA * share }}
                  />
                ))
              : weeks.map((week, i) => (
                  <Bar
                    key={week.weekStart}
                    fraction={
                      week.totalCents === null ? 0 : week.totalCents / max
                    }
                    selected={week.weekStart === selectedStart}
                    touched={i === active}
                    running={week.running}
                    gap={week.totalCents === null}
                    rest={rest}
                    entrance={entrance}
                    delay={i * 45}
                  />
                ))}
          </View>
          {reading ? (
            <View
              pointerEvents="none"
              // Over the figures above, so the card keeps no empty room for it.
              className="absolute items-center justify-center rounded-md border border-navy-line bg-navy-raised px-2"
              style={{
                top: -(BALLOON_HEIGHT + 4),
                left: balloonLeft,
                width: BALLOON_WIDTH,
                height: BALLOON_HEIGHT,
              }}
            >
              <Text
                className="font-semibold text-caption tabular-nums text-ink-inverse"
                numberOfLines={1}
              >
                {messages.chartReading(
                  formatShortWeekRange(reading.weekStart, reading.weekEnd),
                  reading.totalCents === null
                    ? messages.chartNoData
                    : formatMoney(reading.totalCents),
                )}
              </Text>
            </View>
          ) : null}
        </View>
      </GestureDetector>
      {first && last ? (
        <View
          className="flex-row items-center justify-between"
          importantForAccessibility="no-hide-descendants"
        >
          <Text
            className={`font-medium text-caption tabular-nums ${dark ? "text-navy-subtle" : "text-homeMuted"}`}
          >
            {dayMonth(first.weekStart)}
          </Text>
          <Text
            className={`font-medium text-caption tabular-nums ${dark ? "text-navy-subtle" : "text-homeMuted"}`}
          >
            {dayMonth(last.weekStart)}
            {last.running ? ` · ${messages.chartCurrent}` : ""}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * The bar under the finger and when its reading fades: one vibration per new
 * bar, and about 1.2 s after the finger leaves the reading goes away.
 */
function useReading(width: number, count: number) {
  const [active, setActive] = useState<number | null>(null);
  const current = useRef<number | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  const pick = useCallback(
    (x: number) => {
      if (width <= 0 || count === 0) return;
      if (hideTimer.current) clearTimeout(hideTimer.current);
      const index = Math.min(
        count - 1,
        Math.max(0, Math.floor((x / width) * count)),
      );
      if (index === current.current) return;
      current.current = index;
      setActive(index);
      haptics.select();
    },
    [width, count],
  );

  const release = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      current.current = null;
      setActive(null);
    }, HIDE_AFTER_MS);
  }, []);

  return { active, pick, release };
}

function Bar({
  fraction,
  selected,
  touched,
  running,
  gap,
  rest,
  entrance,
  delay,
}: {
  fraction: number;
  selected: boolean;
  touched: boolean;
  running: boolean;
  gap: boolean;
  /** The color of a week that is neither shown nor touched. */
  rest: string;
  entrance: boolean;
  delay: number;
}) {
  const height = useBarFill(fraction, entrance, delay);
  const lit = useLit(selected || touched);
  return (
    <View className="h-full flex-1 justify-end">
      <Animated.View
        className="rounded-sm"
        style={{
          height,
          minHeight: running ? 4 : 2,
          // The touched week is a lighter amber than the one shown.
          opacity: gap ? 0.25 : touched && !selected ? 0.55 : 1,
          backgroundColor: lit.interpolate({
            inputRange: [0, 1],
            outputRange: [rest, colors.amber.DEFAULT],
          }),
        }}
      />
    </View>
  );
}

/** 0 → 1 as a bar turns amber, so changing the week shown cross-fades. */
function useLit(on: boolean) {
  const [lit] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const motion = Animated.timing(lit, {
      toValue: on ? 1 : 0,
      duration: timed(duration.select),
      easing: easing.standard,
      // A color: not on the native driver.
      useNativeDriver: false,
    });
    motion.start();
    return () => motion.stop();
  }, [on, lit]);
  return lit;
}
