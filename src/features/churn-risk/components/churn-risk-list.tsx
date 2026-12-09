import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, FlatList, Text, View } from "react-native";

import { AppShell, Button, RefreshButton } from "@/shared/components";

import { type ChurnRiskState, useChurnRisk } from "../hooks/use-churn-risk";
import { messages } from "../messages";
import { formatDate, formatFetchTime } from "../utils/format-dates";

import { RiskRow } from "./risk-row";

type ShownState = Exclude<ChurnRiskState, { status: "signedOut" }>;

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
  if (state.status === "loading") {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator
          accessible
          accessibilityLabel={messages.loading}
          accessibilityRole="progressbar"
        />
      </View>
    );
  }

  if (state.status === "failed") {
    return (
      <View className="flex-1 justify-center gap-4 p-6">
        <Text className="font-sans text-base text-ink">{state.reason}</Text>
        <Button label={messages.retry} variant="secondary" onPress={retry} />
      </View>
    );
  }

  const { list, fresh, fetchedAt, refreshing, refreshError } = state;
  const listDate = list.calculatedAt ? formatDate(list.calculatedAt) : null;
  const notice =
    refreshError ??
    (fresh ? null : messages.offline(formatFetchTime(fetchedAt)));

  return (
    <FlatList
      testID="churn-risk-list"
      className="flex-1"
      contentContainerClassName="gap-3 p-4"
      data={list.items}
      keyExtractor={(item) => item.customerId}
      // FlatList builds the RefreshControl (pull-to-refresh on touch devices).
      refreshing={refreshing}
      onRefresh={refresh}
      ListHeaderComponent={
        <View className="gap-2">
          {/* Always mounted, so that a notice is announced when it shows up. */}
          <View accessibilityLiveRegion="polite">
            {notice ? (
              <Text className="rounded-lg bg-surface p-3 font-medium text-base text-warning">
                {notice}
              </Text>
            ) : null}
          </View>
          {listDate ? (
            <Text className="font-sans text-sm text-ink-muted">
              {messages.calculatedOn(listDate)}
            </Text>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <Text className="font-sans text-base text-ink">
          {list.calculatedAt ? messages.empty : messages.notCalculated}
        </Text>
      }
      renderItem={({ item }) => <RiskRow item={item} listDate={listDate} />}
    />
  );
}
