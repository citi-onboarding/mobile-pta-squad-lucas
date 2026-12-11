import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptics } from "@/services/haptics";
import { useAlertCount } from "@/shared/contract-alerts";
import {
  easing,
  nativeDriver,
  prefersReducedMotion,
  spring,
} from "@/shared/motion";
import { colors } from "@/styles/tokens";

import { Icon } from "../icon";
import { useElevation, useThemeColors } from "../theme";
import { type AppTab, chooseHomeTab, tabIndex, tabs } from "./tabs";

// The amber pill behind the chosen tab's icon.
const PILL = { width: 56, height: 30, top: 8 };

/**
 * The tab bar, integrated with the screen: the theme's chrome tone with a soft
 * edge instead of a border. An amber pill glides to the chosen tab; each icon
 * and label turn as the pill passes them, so color, position and weight move
 * together.
 */
export function FrameTabBar({ active }: { active: AppTab }) {
  // The contract alerts asking for action, from the last read (US-017).
  const alertCount = useAlertCount();
  const themed = useThemeColors();
  const chrome = useElevation("chrome");
  const insets = useSafeAreaInsets();
  // The bar's own width: on a tablet the app is a centered column.
  const [width, setWidth] = useState(0);
  const itemWidth = width / tabs.length;
  const index = tabIndex(active);

  const [mark] = useState(() => new Animated.Value(index));
  // The tab the pill leaves: only it and the new one change on the way, so
  // a tab the pill crosses keeps its look.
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
    const motion = Animated.spring(mark, {
      toValue: index,
      ...spring.indicator,
      useNativeDriver: nativeDriver,
    });
    motion.start();
    return () => motion.stop();
  }, [index, mark]);

  // 1 when the pill sits on tab `i`, fading to 0 a tab away.
  const onTab = (i: number) =>
    mark.interpolate({
      inputRange: [i - 1, i, i + 1],
      outputRange: [0, 1, 0],
      extrapolate: "clamp",
    });

  return (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      className="flex-row bg-chrome"
      style={[chrome, { paddingBottom: insets.bottom }]}
    >
      {/* Drawn once the bar knows its width. */}
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: PILL.top,
            left: 0,
            width: PILL.width,
            height: PILL.height,
            borderRadius: PILL.height / 2,
            backgroundColor: colors.amber.DEFAULT,
            transform: [
              {
                translateX: mark.interpolate({
                  inputRange: [0, 1],
                  outputRange: [
                    (itemWidth - PILL.width) / 2,
                    (itemWidth - PILL.width) / 2 + itemWidth,
                  ],
                  extrapolate: "extend",
                }),
              },
            ],
          }}
        />
      ) : null}
      {tabs.map((tab, i) => {
        const on = tab.key === active;
        const count = tab.key === "alerts" ? alertCount : undefined;
        const lit = i === index || i === from ? onTab(i) : 0;
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={count ? `${tab.label} (${count})` : tab.label}
            accessibilityState={{ selected: on }}
            aria-selected={on}
            onPress={() => {
              // Início also brings its own screen back to the current week.
              if (tab.key === "home") chooseHomeTab();
              if (on) return;
              haptics.select();
              // Tabs: "back" returns to Início (backBehavior firstRoute).
              router.navigate(tab.href as never);
            }}
            className="flex-1 items-center pb-2"
            style={{ paddingTop: PILL.top }}
          >
            <View
              className="items-center justify-center"
              style={{ height: PILL.height, width: PILL.width }}
            >
              <Icon name={tab.icon} size={22} color={themed.ink.muted} />
              <Animated.View
                style={{ position: "absolute", opacity: lit }}
                pointerEvents="none"
              >
                <Icon
                  name={tab.icon}
                  size={22}
                  strokeWidth={2.3}
                  color={colors.navy.DEFAULT}
                />
              </Animated.View>
              {count ? <CountBadge count={count} /> : null}
            </View>
            <View className="mt-1 items-center">
              <Text className="font-medium text-caption text-ink-muted">
                {tab.label}
              </Text>
              <Animated.View
                style={{ position: "absolute", opacity: lit }}
                pointerEvents="none"
              >
                <Text className="font-semibold text-caption text-ink">
                  {tab.label}
                </Text>
              </Animated.View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The alert count on a tab. A new count pops in so the change is noticed; the
 * animation belongs to the badge itself, so it stops with it when the badge or
 * the bar leaves, and it does not run when the device asks for less motion.
 */
function CountBadge({ count }: { count: number }) {
  const [pop] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    pop.setValue(0);
    const motion = Animated.timing(pop, {
      toValue: 1,
      duration: 380,
      easing: easing.enter,
      useNativeDriver: nativeDriver,
    });
    motion.start();
    return () => motion.stop();
  }, [count, pop]);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 31,
        top: 0,
        transform: [
          {
            scale: pop.interpolate({
              inputRange: [0, 0.6, 1],
              outputRange: [0.6, 1.15, 1],
            }),
          },
        ],
      }}
    >
      <View
        className="h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-chrome bg-danger px-1"
        accessible={false}
      >
        <Text className="font-bold text-[10px] leading-[12px] tabular-nums text-ink-inverse">
          {count}
        </Text>
      </View>
    </Animated.View>
  );
}
