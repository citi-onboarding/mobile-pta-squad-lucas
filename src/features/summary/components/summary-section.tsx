import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";

import { Button } from "@/shared/components";

import { useDashboardSummary } from "../hooks/use-dashboard-summary";
import { messages } from "../messages";
import type { SummarySectionProps, WeeklyRevenue } from "../types";
import {
  formatBrl,
  formatChangePct,
  formatFetchTime,
  formatWeekRange,
  shiftCalendarDay,
} from "../utils/format";

function Loading() {
  return (
    <View className="items-center justify-center rounded-lg bg-surface py-10">
      <ActivityIndicator
        accessible
        accessibilityLabel={messages.loading}
        accessibilityRole="progressbar"
      />
    </View>
  );
}

function WeekButton({
  label,
  arrow,
  disabled,
  onPress,
}: {
  label: string;
  arrow: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      className={`min-h-11 min-w-11 items-center justify-center rounded-md ${disabled ? "opacity-40" : "active:bg-surfaceBorder"}`}
    >
      <Text className="font-semibold text-lg text-hero">{arrow}</Text>
    </Pressable>
  );
}

function SellerRevenue({ revenue }: { revenue: WeeklyRevenue }) {
  return (
    <View className="gap-2 rounded-lg border border-surfaceBorder bg-surface px-4 py-3 shadow-sm">
      <Text className="font-medium text-sm text-homeMuted">
        {messages.bySellerTitle}
      </Text>
      {revenue.bySeller.length === 0 ? (
        <Text className="font-sans text-sm text-homeMuted">
          {messages.noSellers}
        </Text>
      ) : (
        <View className="gap-2">
          {revenue.bySeller.map((seller) => (
            <View
              key={seller.sellerId ?? seller.sellerName}
              className="flex-row items-center justify-between gap-2"
            >
              <Text className="flex-1 font-sans text-sm text-hero">
                {seller.sellerName}
              </Text>
              <Text className="font-semibold text-sm text-hero">
                {formatBrl(seller.revenueCents)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function SummaryContent({
  current,
  weekStart,
  historical,
  pending,
  refreshError,
  selectWeek,
  refresh,
  retry,
}: ReturnType<typeof useDashboardSummary>) {
  if (!current) {
    if (pending) return <Loading />;
    return (
      <View className="gap-3 rounded-lg border border-surfaceBorder bg-surface p-5">
        <Text className="font-medium text-base text-ink">
          {messages.loadError}
        </Text>
        <Button label={messages.retry} variant="primary" onPress={retry} />
      </View>
    );
  }

  const { data } = current;
  const selectedStart = weekStart ?? data.revenue.weekStart;
  const selectedEnd = weekStart
    ? shiftCalendarDay(weekStart, 6)
    : data.revenue.weekEnd;
  const nextWeek = shiftCalendarDay(selectedStart, 7);
  const revenue = weekStart ? historical?.data : data.revenue;
  const snapshot = weekStart ? historical : current;
  const formattedTime = snapshot ? formatFetchTime(snapshot.fetchedAt) : null;
  const offline = snapshot && !snapshot.fresh && formattedTime;
  const refreshing = pending === "refreshing";

  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between gap-2 rounded-md border border-surfaceBorder bg-surface">
        <WeekButton
          label={messages.previousWeek}
          arrow="‹"
          disabled={pending !== null}
          onPress={() => selectWeek(shiftCalendarDay(selectedStart, -7))}
        />
        <Text
          className="font-medium text-sm text-hero"
          accessibilityLiveRegion="polite"
        >
          {formatWeekRange(selectedStart, selectedEnd)}
        </Text>
        <WeekButton
          label={messages.nextWeek}
          arrow="›"
          disabled={!weekStart || pending !== null}
          onPress={() =>
            selectWeek(nextWeek < data.revenue.weekStart ? nextWeek : null)
          }
        />
      </View>

      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 font-sans text-xs text-homeMuted">
          {Platform.OS !== "web" && messages.pullToRefresh}
          {formattedTime && Platform.OS !== "web" ? " · " : null}
          {formattedTime && messages.updatedAt(formattedTime)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: pending !== null, busy: refreshing }}
          disabled={pending !== null}
          onPress={refresh}
          className={`min-h-11 justify-center px-2 ${pending ? "opacity-50" : ""}`}
        >
          <Text className="font-semibold text-xs text-hero">
            {refreshing ? messages.refreshing : messages.refresh}
          </Text>
        </Pressable>
      </View>

      <View
        accessibilityLiveRegion="polite"
        className={offline || refreshError ? "gap-2" : "hidden"}
      >
        {offline ? (
          <Text className="rounded-md border border-warningBorder bg-warningSurface p-3 font-medium text-sm text-warning">
            {messages.offlineBanner(formattedTime)}
          </Text>
        ) : null}
        {refreshError ? (
          <Text className="rounded-md border border-dangerBorder bg-dangerSurface p-3 font-medium text-sm text-danger">
            {messages.refreshError}
          </Text>
        ) : null}
      </View>

      {revenue ? (
        <View className="rounded-lg bg-hero px-4 py-3">
          <Text className="font-medium text-sm text-homeOnHero">
            {messages.revenueTitle}
          </Text>
          <Text className="font-semibold text-3xl text-accent">
            {formatBrl(revenue.totalCents)}
          </Text>
          <View className="flex-row items-center gap-1">
            {revenue.changePct ? (
              <Text
                aria-hidden
                className="font-semibold text-sm text-homeOnHero"
              >
                {revenue.changePct > 0 ? "↑" : "↓"}
              </Text>
            ) : null}
            <Text className="font-sans text-sm text-homeOnHero">
              {revenue.changePct === null
                ? messages.noBaseline
                : messages.vsPreviousWeek(formatChangePct(revenue.changePct))}
            </Text>
          </View>
        </View>
      ) : pending ? (
        <Loading />
      ) : (
        <View className="gap-3 rounded-lg border border-surfaceBorder bg-surface p-4">
          <Text className="font-medium text-sm text-hero">
            {messages.historicalUnavailable}
          </Text>
          <Button label={messages.retry} variant="secondary" onPress={retry} />
        </View>
      )}

      {weekStart ? (
        <Text className="font-medium text-xs text-homeMuted">
          {current.fresh
            ? messages.currentIndicators
            : messages.offlineIndicators(formatFetchTime(current.fetchedAt))}
        </Text>
      ) : null}
      <View className="flex-row gap-3">
        <View className="flex-1 rounded-lg border border-dangerBorder bg-dangerSurface px-3 py-2.5">
          <Text className="font-semibold text-xs text-danger">
            {messages.overdueTitle}
          </Text>
          <Text className="font-semibold text-2xl text-danger">
            {String(data.overdue.customerCount)}
          </Text>
          <Text className="font-sans text-xs text-danger">
            {messages.overdueAmount(formatBrl(data.overdue.totalOverdueCents))}
          </Text>
        </View>
        <View className="flex-1 rounded-lg border border-warningBorder bg-warningSurface px-3 py-2.5">
          <Text className="font-semibold text-xs text-warning">
            {messages.riskTitle}
          </Text>
          <Text className="font-semibold text-2xl text-warning">
            {messages.highRisk(data.churnRisk.highCount)}
          </Text>
          <Text className="font-sans text-xs text-warning">
            {messages.mediumRisk(data.churnRisk.mediumCount)}
          </Text>
        </View>
      </View>

      {revenue ? <SellerRevenue revenue={revenue} /> : null}
    </View>
  );
}

export function SummarySection({
  credential,
  onUnauthorized,
  renderHome,
}: SummarySectionProps) {
  const summary = useDashboardSummary(credential, onUnauthorized);
  const content = <SummaryContent {...summary} />;

  return (
    renderHome?.({
      summary: content,
      refreshing: summary.pending === "refreshing",
      onRefresh: summary.refresh,
      onHome: () => summary.selectWeek(null),
    }) ?? content
  );
}
