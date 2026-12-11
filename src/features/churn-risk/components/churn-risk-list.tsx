import { router } from "expo-router";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Animated, ScrollView, Text, View } from "react-native";

import { onSessionRejected, onSignedOut } from "@/services/session";
import {
  AppShell,
  Button,
  Icon,
  type IconName,
  RefreshButton,
  SegmentedControl,
  Skeleton,
  PullRefreshArea,
  useThemeColors,
  usePullRefresh,
} from "@/shared/components";
import {
  duration,
  easing,
  nativeDriver,
  prefersReducedMotion,
} from "@/shared/motion";
import { formatFetchedAt } from "@/shared/utils";
import { space } from "@/styles/tokens";

import { useChurnRisk } from "../hooks/use-churn-risk";
import { messages } from "../messages";
import type { ChurnRiskItem } from "../types";
import { formatDate } from "../utils/format-dates";

import { RiskDetailSheet } from "./risk-detail-sheet";
import { RiskRow } from "./risk-row";

type ChurnRiskState = ReturnType<typeof useChurnRisk>["state"];
type ShownState = Exclude<ChurnRiskState, { status: "signedOut" }>;
type Filter = "ALL" | "HIGH" | "MEDIUM";

/**
 * A filter change: the list on screen fades out quickly, the filtered one
 * comes in rising a little. The filter itself answers at once; only the list
 * waits for its turn. Without motion the list follows in the same render.
 */
function useFilteredSwap<K>(key: K) {
  const [shownKey, setShownKey] = useState(key);
  const [opacity] = useState(() => new Animated.Value(1));
  if (key !== shownKey && prefersReducedMotion()) setShownKey(key);
  useEffect(() => {
    if (key === shownKey) return;
    const out = Animated.timing(opacity, {
      toValue: 0,
      duration: 90,
      easing: easing.exit,
      useNativeDriver: nativeDriver,
    });
    let swapped = false;
    out.start(({ finished }) => {
      if (!finished) return;
      swapped = true;
      setShownKey(key);
      Animated.timing(opacity, {
        toValue: 1,
        duration: duration.list - 60,
        easing: easing.enter,
        useNativeDriver: nativeDriver,
      }).start();
    });
    // Stopping an animation stops every animation of its value: once the
    // list swapped, the fade-in must go on.
    return () => {
      if (!swapped) out.stop();
    };
  }, [key, shownKey, opacity]);
  const style = {
    opacity,
    transform: [
      {
        translateY: opacity.interpolate({
          inputRange: [0, 1],
          outputRange: [8, 0],
        }),
      },
    ],
  };
  // A new session: the list is simply back on its first filter, with no motion.
  const jumpTo = useCallback(
    (next: K) => {
      opacity.setValue(1);
      setShownKey(next);
    },
    [opacity],
  );
  return { shownKey, style, jumpTo };
}

export function ChurnRiskList() {
  const { state, busy, retry, refresh } = useChurnRisk();
  const signedOut = state.status === "signedOut";

  // Without a session the sign-in lives on the home: go to it.
  useEffect(() => {
    if (signedOut) router.navigate("/");
  }, [signedOut]);

  if (state.status === "signedOut") return null;

  return (
    <AppShell
      title={messages.title}
      active="risk"
      // Header action next to the title: refreshes a shown list, retries otherwise.
      action={
        <RefreshButton
          tone="onNavy"
          accessibilityLabel={messages.refresh}
          busy={busy}
          onPress={state.status === "ready" ? refresh : retry}
        />
      }
    >
      <ChurnRiskBody state={state} retry={retry} refresh={refresh} />
    </AppShell>
  );
}

function ChurnRiskBody({
  state,
  retry,
  refresh,
}: {
  state: ShownState;
  retry: () => void;
  refresh: () => void;
}) {
  // Kept here, so it survives a refresh and a change of tab (the tab stays
  // mounted); a new session starts on "Todos" again.
  const [band, setBand] = useState<Filter>("ALL");
  const { shownKey: shownBand, style: swap, jumpTo } = useFilteredSwap(band);
  // The customer in the detail sheet, kept while the sheet slides away.
  const [opened, setOpened] = useState<ChurnRiskItem | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const pulling = usePullRefresh(
    state.status === "ready" && state.refreshing,
    refresh,
    state.status === "ready",
  );

  useEffect(() => {
    const reset = () => {
      setBand("ALL");
      jumpTo("ALL");
      setSheetOpen(false);
    };
    const stopSignOut = onSignedOut(reset);
    const stopRejected = onSessionRejected(reset);
    return () => {
      stopSignOut();
      stopRejected();
    };
  }, [jumpTo]);

  if (state.status === "loading") return <LoadingCards />;

  if (state.status === "failed") {
    return (
      <View className="flex-1 justify-center bg-background p-6">
        <StateCard icon="wifiOff" text={state.reason}>
          <Button label={messages.retry} variant="secondary" onPress={retry} />
        </StateCard>
      </View>
    );
  }

  const { data: list, fresh, fetchedAt, refreshError } = state;
  const listDate = list.calculatedAt ? formatDate(list.calculatedAt) : null;
  const shownFrom = formatFetchedAt(fetchedAt);
  const notice = refreshError
    ? messages.refreshFailed(refreshError, shownFrom)
    : fresh
      ? null
      : messages.offline(shownFrom);
  const high = list.items.filter((item) => item.band === "HIGH").length;
  const filters = [
    { key: "ALL", label: messages.filterAll, count: list.items.length },
    {
      key: "HIGH",
      label: messages.filterHigh,
      count: high,
      countTone: "text-danger",
    },
    {
      key: "MEDIUM",
      label: messages.filterMedium,
      count: list.items.length - high,
      countTone: "text-warning",
    },
  ] as const;
  const shown =
    shownBand === "ALL"
      ? list.items
      : list.items.filter((item) => item.band === shownBand);

  return (
    <View className="flex-1 bg-background">
      {/* The filter stays in view while the list scrolls under it. */}
      {list.items.length > 0 ? (
        <View className="px-screen pb-1 pt-screen">
          <SegmentedControl
            segments={filters}
            value={band}
            onChange={setBand}
          />
        </View>
      ) : null}
      <PullRefreshArea
        gesture={pulling.gesture}
        indicator={pulling.indicator}
        contentStyle={pulling.contentStyle}
      >
        <ScrollView
          testID="churn-risk-list"
          className="flex-1"
          contentContainerClassName="gap-gutter px-screen pb-section pt-gutter"
          {...pulling.scrollProps}
        >
          {/* Always mounted, so that a notice is announced when it shows up. */}
          <View accessibilityLiveRegion="polite">
            {notice ? (
              <View className="rounded-card bg-amber-soft px-4 py-3">
                <Text className="font-medium text-meta text-warning">
                  {notice}
                </Text>
              </View>
            ) : null}
          </View>
          {listDate ? (
            <Text className="px-1 font-medium text-meta text-ink-muted">
              {messages.calculatedOn(listDate)}
            </Text>
          ) : null}
          <Animated.View style={[{ gap: space.gutter }, swap]}>
            {shown.length === 0 ? (
              <StateCard
                icon={list.calculatedAt ? "check" : "clock"}
                text={
                  list.items.length > 0 && shownBand !== "ALL"
                    ? messages.emptyBand[shownBand]
                    : list.calculatedAt
                      ? messages.empty
                      : messages.notCalculated
                }
              />
            ) : (
              shown.map((item) => (
                <RiskRow
                  key={item.customerId}
                  item={item}
                  listDate={listDate}
                  onOpen={() => {
                    setOpened(item);
                    setSheetOpen(true);
                  }}
                />
              ))
            )}
          </Animated.View>
        </ScrollView>
      </PullRefreshArea>
      <RiskDetailSheet
        item={opened}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

/** The shape of the list while it loads: cards that breathe. */
function LoadingCards() {
  return (
    <View
      accessible
      accessibilityLabel={messages.loading}
      accessibilityRole="progressbar"
      className="flex-1 gap-gutter bg-background px-screen pt-screen"
    >
      <Skeleton width="100%" height={40} rounded="12px" />
      <Skeleton width={150} height={14} />
      {[0, 1, 2, 3].map((i) => (
        <View key={i} className="gap-2.5 rounded-card bg-surface p-card">
          <View className="flex-row justify-between">
            <Skeleton width="60%" height={18} />
            <Skeleton width={70} height={18} rounded="9999px" />
          </View>
          <Skeleton width="90%" height={14} />
          <Skeleton width="55%" height={12} />
        </View>
      ))}
    </View>
  );
}

/** An empty list or a failure: an icon, the sentence and, if any, the action. */
function StateCard({
  icon,
  text,
  children,
}: {
  icon: IconName;
  text: string;
  children?: ReactNode;
}) {
  const themed = useThemeColors();
  return (
    <View className="items-center gap-4 rounded-card bg-surface px-6 py-8">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-sunken">
        <Icon name={icon} size={26} color={themed.ink.muted} />
      </View>
      <Text className="text-center font-medium text-base leading-6 text-ink-soft">
        {text}
      </Text>
      {children ? <View className="self-stretch">{children}</View> : null}
    </View>
  );
}
