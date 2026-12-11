import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";

import {
  Button,
  Icon,
  onHomeTabChosen,
  PressableScale,
  Skeleton,
  useElevation,
  useTheme,
  useThemeColors,
} from "@/shared/components";
import {
  type CachedResult,
  formatFetchTime as formatShownTime,
  formatMoneyRounded,
} from "@/shared/utils";
import { colors, radius as radii, space } from "@/styles/tokens";

import { useDashboardSummary } from "../hooks/use-dashboard-summary";
import { stage, useBarFill, useCountUp, useIntro } from "../hooks/use-intro";
import { useRevenueHistory } from "../hooks/use-revenue-history";
import { useSelectedWeek } from "../hooks/use-selected-week";
import { messages } from "../messages";
import { RevenueChart } from "./revenue-chart";
import type {
  DashboardSummary,
  SummarySectionProps,
  WeeklyRevenue,
} from "../types";
import {
  formatChangePct,
  formatFetchTime,
  formatShortWeekRange,
  shiftCalendarDay,
} from "../utils/format";

const radius = parseInt(radii.card, 10);

/** The smallest touch target, in points. */
const TOUCH = 44;

/**
 * The revenue card: white with a quiet border in the light theme, so the navy
 * header is the only heavy block; navy in the dark theme.
 */
function useRevenueCard() {
  const dark = useTheme().theme === "dark";
  return {
    dark,
    card: dark ? "border-navy-line bg-navy" : "border-line bg-surface",
    title: dark ? "text-navy-muted" : "text-homeMuted",
    detail: dark ? "text-navy-subtle" : "text-homeMuted",
    placeholder: dark ? "bg-navy-raised" : "bg-sunken",
  };
}

type Summary = {
  /** The current week's answer; `undefined` until the first read ends well. */
  current?: CachedResult<DashboardSummary>;
  /** The summary has no answer yet, or is being read again. */
  loading: boolean;
  /** The first read failed with nothing saved. */
  failed: boolean;
  refreshError: boolean;
  /** The past week shown, `null` for the current one. */
  weekStart: string | null;
  historical: CachedResult<WeeklyRevenue> | null;
  weekLoading: boolean;
  selectWeek: (weekStart: string | null) => void;
  retry: () => void;
  retryWeek: () => void;
  history: ReturnType<typeof useRevenueHistory>;
};

/**
 * Início, the manager's week at a glance (US-016, S3-03): the revenue first,
 * with the week it belongs to, then what needs attention, then the sellers.
 */
function SummaryContent({
  current,
  loading,
  failed,
  refreshError,
  weekStart,
  historical,
  weekLoading,
  selectWeek,
  retry,
  retryWeek,
  history,
}: Summary) {
  const intro = useIntro(Boolean(current));
  const look = useRevenueCard();
  const themed = useThemeColors();
  const { progress } = intro;
  // The entrance: the revenue first, then what needs attention, then the
  // sellers; about 600 ms, never blocking a touch.
  const rise = (start: number, end: number, distance = 12) => ({
    opacity: stage(progress, start, end),
    transform: [{ translateY: stage(progress, start, end, distance, 0) }],
  });

  if (!current) {
    if (failed) return <FailedCard text={messages.loadError} onRetry={retry} />;
    return <LoadingSummary />;
  }

  const { data } = current;
  const selectedStart = weekStart ?? data.revenue.weekStart;
  const selectedEnd = weekStart
    ? shiftCalendarDay(weekStart, 6)
    : data.revenue.weekEnd;
  const nextWeek = shiftCalendarDay(selectedStart, 7);
  const revenue = weekStart ? historical?.data : data.revenue;
  const snapshot = weekStart ? historical : current;
  const fetchTime = snapshot ? formatFetchTime(snapshot.fetchedAt) : null;
  const offline = snapshot && !snapshot.fresh && fetchTime;
  const busy = loading || weekLoading;
  const status = [
    // Offline, the notice above already says when the data is from.
    fetchTime && !offline ? messages.updatedAt(fetchTime) : null,
    // A past week: the counts below are today's, not that week's.
    weekStart
      ? current.fresh
        ? messages.currentIndicators
        : messages.offlineIndicators(formatFetchTime(current.fetchedAt))
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      {/* Always mounted, so that a notice is announced when it shows up. */}
      <View
        accessibilityLiveRegion="polite"
        className="gap-2"
        // Empty, it takes no room: no gap of its own above the revenue.
        style={
          offline || refreshError ? undefined : { marginBottom: -space.gutter }
        }
      >
        {offline && snapshot ? (
          <Notice
            text={messages.offline(formatShownTime(snapshot.fetchedAt))}
          />
        ) : null}
        {refreshError ? <Notice text={messages.refreshError} /> : null}
      </View>

      <Animated.View style={rise(0, 0.45)}>
        <View
          className={`gap-3 overflow-hidden rounded-card border p-4 ${look.card}`}
        >
          <WeekPicker
            range={formatShortWeekRange(selectedStart, selectedEnd)}
            canGoBack={!busy}
            canGoForward={Boolean(weekStart) && !busy}
            onBack={() => selectWeek(shiftCalendarDay(selectedStart, -7))}
            onForward={() =>
              selectWeek(nextWeek < data.revenue.weekStart ? nextWeek : null)
            }
          />
          {revenue ? (
            <>
              <RevenueFigures revenue={revenue} entrance={intro.fresh} />
              <RevenueChart
                weeks={[
                  ...(history.weeks ?? []).map((week) => ({
                    ...week,
                    running: false,
                  })),
                  {
                    weekStart: data.revenue.weekStart,
                    weekEnd: data.revenue.weekEnd,
                    totalCents: data.revenue.totalCents,
                    running: true,
                  },
                ]}
                selectedStart={selectedStart}
                loading={!history.weeks}
                entrance={intro.fresh}
              />
            </>
          ) : weekLoading ? (
            <View className="gap-2 py-1">
              <View className={`h-10 w-48 rounded-md ${look.placeholder}`} />
              <View className={`h-4 w-40 rounded-md ${look.placeholder}`} />
            </View>
          ) : (
            <View className="gap-3">
              <Text className={`font-medium text-body ${look.title}`}>
                {messages.historicalUnavailable}
              </Text>
              <Button
                label={messages.retry}
                variant="secondary"
                onPress={retryWeek}
              />
            </View>
          )}
        </View>
      </Animated.View>

      {/* Nothing to say (offline, current week): no empty line. */}
      {status || weekStart ? (
        <View className="flex-row items-center justify-between gap-3 px-1">
          <Text className="flex-1 font-medium text-caption text-ink-muted">
            {status}
          </Text>
          {weekStart ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={messages.currentWeek}
              disabled={busy}
              onPress={() => selectWeek(null)}
              // A link, like "Em risco ›": text and chevron. The touch is
              // 44 pt tall; the link inside stays small.
              className="-my-3 flex-row items-center gap-0.5 active:opacity-60"
              style={{ minHeight: TOUCH }}
            >
              <Text className="font-semibold text-meta text-ink">
                {messages.currentWeek}
              </Text>
              <Icon
                name="chevronRight"
                size={14}
                strokeWidth={2.4}
                color={themed.ink.DEFAULT}
              />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Animated.View
        style={[
          { flexDirection: "row", gap: space.gutter },
          rise(0.3, 0.7, 10),
        ]}
      >
        <OverdueCard data={data} />
        <RiskCard data={data} />
      </Animated.View>

      {revenue ? (
        <Animated.View style={rise(0.45, 0.85, 10)}>
          <SellersCard revenue={revenue} entrance={intro.fresh} />
        </Animated.View>
      ) : null}
    </>
  );
}

function WeekPicker({
  range,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
}: {
  range: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
}) {
  const look = useRevenueCard();
  return (
    <View className="-my-2 flex-row items-center justify-between gap-2">
      <Text
        className={`flex-1 font-medium text-meta ${look.title}`}
        numberOfLines={1}
      >
        {messages.revenueTitle}
      </Text>
      <View className="-mr-3 flex-row items-center">
        <WeekArrow
          icon="chevronLeft"
          label={messages.previousWeek}
          disabled={!canGoBack}
          onPress={onBack}
        />
        <Text
          accessibilityLiveRegion="polite"
          className={`font-medium text-caption tabular-nums ${look.detail}`}
        >
          {range}
        </Text>
        <WeekArrow
          icon="chevronRight"
          label={messages.nextWeek}
          disabled={!canGoForward}
          onPress={onForward}
        />
      </View>
    </View>
  );
}

function WeekArrow({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: "chevronLeft" | "chevronRight";
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const { dark } = useRevenueCard();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      // The arrow is small; the touch is not (44 pt).
      className={`h-11 w-11 items-center justify-center rounded-md ${dark ? "active:bg-navy-raised" : "active:bg-sunken"}`}
      style={{
        minHeight: TOUCH,
        minWidth: TOUCH,
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Icon
        name={icon}
        size={18}
        strokeWidth={2.4}
        color={colors.amber.DEFAULT}
      />
    </Pressable>
  );
}

function RevenueFigures({
  revenue,
  entrance,
}: {
  revenue: WeeklyRevenue;
  entrance: boolean;
}) {
  const shownCents = useCountUp(revenue.totalCents, entrance, 100);
  const look = useRevenueCard();
  const change = revenue.changePct;
  const down = change !== null && change < 0;
  const flat = change !== null && Math.abs(change) < 0.05;
  // The light signals on navy; the stronger red and green on white.
  const signal = look.dark
    ? down
      ? colors.signal.down
      : colors.signal.up
    : down
      ? colors.danger.DEFAULT
      : colors.success.DEFAULT;

  return (
    <View className="gap-1">
      <Text
        // The real total for screen readers, whatever the count shows.
        accessibilityLabel={formatMoneyRounded(revenue.totalCents)}
        className={`font-bold text-display tabular-nums ${look.dark ? "text-amber" : "text-ink"}`}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatMoneyRounded(shownCents)}
      </Text>
      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
        {change !== null && !flat ? (
          <>
            <View className="flex-row items-center gap-1">
              <Icon
                name={down ? "arrowDown" : "arrowUp"}
                size={14}
                strokeWidth={2.4}
                color={signal}
              />
              <Text
                className="font-semibold text-meta tabular-nums"
                style={{ color: signal }}
              >
                {formatChangePct(change)}
              </Text>
            </View>
            <Text className={`font-medium text-meta ${look.detail}`}>
              {messages.versusPrevious}
            </Text>
          </>
        ) : (
          <Text className={`font-semibold text-caption ${look.title}`}>
            {change === null ? messages.noBaseline : messages.equal}
          </Text>
        )}
      </View>
    </View>
  );
}

function OverdueCard({ data }: { data: DashboardSummary }) {
  const card = useElevation("card");
  const { customerCount, totalOverdueCents } = data.overdue;
  const amount = messages.overdueAmount(formatMoneyRounded(totalOverdueCents));
  return (
    // Informative only: no press look, since it opens nothing yet.
    <View
      accessible
      accessibilityLabel={`${messages.overdueTitle}: ${customerCount} ${messages.overdueCustomers(customerCount)}, ${amount}`}
      className="flex-1 gap-2 rounded-card bg-surface p-card"
      style={card}
    >
      <View className="flex-row items-center gap-1.5">
        <View className="h-2 w-2 rounded-full bg-danger" />
        <Text className="font-semibold text-meta text-ink-muted">
          {messages.overdueTitle}
        </Text>
      </View>
      <View className="flex-row items-baseline gap-1.5">
        <Text className="font-bold text-figure tabular-nums text-ink">
          {customerCount}
        </Text>
        <Text className="font-medium text-meta text-ink-muted">
          {messages.overdueCustomers(customerCount)}
        </Text>
      </View>
      <Text
        className="font-semibold text-meta tabular-nums text-danger"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {amount}
      </Text>
    </View>
  );
}

function RiskCard({ data }: { data: DashboardSummary }) {
  const themed = useThemeColors();
  const card = useElevation("card");
  const { highCount, mediumCount } = data.churnRisk;
  return (
    <PressableScale
      accessibilityRole="button"
      // The name holds all the visible text (WCAG 2.5.3).
      accessibilityLabel={`${messages.riskTitle}: ${highCount} ${messages.riskHigh}, ${messages.mediumRisk(mediumCount)}`}
      accessibilityHint={messages.openRisk}
      onPress={() => router.navigate("/churn-risk")}
      // The shadow goes on the moving box, rounded like the card.
      style={[{ flex: 1, borderRadius: radius }, card]}
      className="gap-2 rounded-card bg-surface p-card"
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5">
          <View className="h-2 w-2 rounded-full bg-amber" />
          <Text className="font-semibold text-meta text-ink-muted">
            {messages.riskTitle}
          </Text>
        </View>
        <Icon name="chevronRight" size={16} color={themed.ink.muted} />
      </View>
      <View className="flex-row items-baseline gap-1.5">
        <Text className="font-bold text-figure tabular-nums text-ink">
          {highCount}
        </Text>
        <Text className="font-semibold text-headline text-ink-soft">
          {messages.riskHigh}
        </Text>
      </View>
      <Text className="font-medium text-meta tabular-nums text-ink-muted">
        {messages.mediumRisk(mediumCount)}
      </Text>
    </PressableScale>
  );
}

function SellersCard({
  revenue,
  entrance,
}: {
  revenue: WeeklyRevenue;
  entrance: boolean;
}) {
  const card = useElevation("card");
  const top = Math.max(1, ...revenue.bySeller.map((s) => s.revenueCents));
  return (
    <View className="gap-4 rounded-card bg-surface p-5" style={card}>
      <Text
        accessibilityRole="header"
        className="font-semibold text-headline text-ink"
      >
        {messages.bySellerTitle}
      </Text>
      {revenue.bySeller.length === 0 ? (
        <Text className="font-medium text-body text-ink-muted">
          {messages.noSellers}
        </Text>
      ) : (
        revenue.bySeller.map((seller, i) => (
          <SellerRow
            key={seller.sellerId ?? seller.sellerName}
            name={seller.sellerName}
            cents={seller.revenueCents}
            share={seller.revenueCents / top}
            entrance={entrance}
            // One bar after another, after the card settles in.
            delay={320 + i * 70}
          />
        ))
      )}
    </View>
  );
}

function SellerRow({
  name,
  cents,
  share,
  entrance,
  delay,
}: {
  name: string;
  cents: number;
  share: number;
  entrance: boolean;
  delay: number;
}) {
  const themed = useThemeColors();
  const width = useBarFill(share, entrance, delay);
  return (
    <View
      accessible
      accessibilityLabel={`${name}: ${formatMoneyRounded(cents)}`}
      className="gap-2"
    >
      <View className="flex-row items-baseline justify-between gap-3">
        <Text
          className="flex-1 font-medium text-body text-ink-soft"
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text className="font-semibold text-body tabular-nums text-ink">
          {formatMoneyRounded(cents)}
        </Text>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-sunken">
        <Animated.View
          style={{
            height: "100%",
            width,
            borderRadius: 9999,
            backgroundColor: themed.bar,
          }}
        />
      </View>
    </View>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <View className="rounded-card bg-amber-soft px-4 py-3">
      <Text className="font-medium text-meta text-warning">{text}</Text>
    </View>
  );
}

function FailedCard({ text, onRetry }: { text: string; onRetry: () => void }) {
  const themed = useThemeColors();
  const card = useElevation("card");
  return (
    <View
      className="items-center gap-4 rounded-card bg-surface px-6 py-8"
      style={card}
    >
      <View className="h-14 w-14 items-center justify-center rounded-full bg-sunken">
        <Icon name="wifiOff" size={26} color={themed.ink.muted} />
      </View>
      <Text className="text-center font-medium text-body text-ink-soft">
        {text}
      </Text>
      <View className="self-stretch">
        <Button label={messages.retry} variant="secondary" onPress={onRetry} />
      </View>
    </View>
  );
}

/** The home's shape while the numbers load. */
function LoadingSummary() {
  const card = useElevation("card");
  const look = useRevenueCard();
  return (
    <View
      accessible
      accessibilityLabel={messages.loading}
      accessibilityRole="progressbar"
      className="gap-gutter"
    >
      <View className={`h-[148px] rounded-card border ${look.card}`} />
      <View className="flex-row gap-gutter">
        {[0, 1].map((i) => (
          <View
            key={i}
            className="flex-1 gap-2.5 rounded-card bg-surface p-card"
            style={card}
          >
            <Skeleton width={70} height={12} />
            <Skeleton width={44} height={28} />
            <Skeleton width="80%" height={12} />
          </View>
        ))}
      </View>
      <View className="gap-4 rounded-card bg-surface p-5" style={card}>
        <Skeleton width={110} height={16} />
        {[0, 1, 2, 3].map((i) => (
          <View key={i} className="gap-2">
            <Skeleton width="100%" height={14} />
            <Skeleton width={`${90 - i * 15}%`} height={6} />
          </View>
        ))}
      </View>
    </View>
  );
}

export function SummarySection({ renderHome }: SummarySectionProps) {
  const query = useDashboardSummary();
  const [weekStart, setWeekStart] = useState<string | null>(null);
  // Changes when the home refreshes: the weeks are read again with it.
  const [reload, setReload] = useState(0);
  const week = useSelectedWeek(weekStart, reload);
  const ready = query.state.status === "ready" ? query.state : null;
  const history = useRevenueHistory(ready?.data.revenue.weekStart, reload);

  // The Início tab brings the screen back to the current week.
  useEffect(() => onHomeTabChosen(() => setWeekStart(null)), []);

  const weekLoading = week.loading;
  const selectWeek = (selected: string | null) => {
    if (weekLoading || selected === weekStart) return;
    setWeekStart(selected);
  };
  const refresh = () => {
    setReload((key) => key + 1);
    return query.refresh();
  };

  const content = (
    <SummaryContent
      current={ready ?? undefined}
      loading={query.busy}
      failed={query.state.status === "failed"}
      refreshError={Boolean(ready?.refreshError)}
      weekStart={weekStart}
      historical={week.snapshot}
      weekLoading={weekLoading}
      selectWeek={selectWeek}
      retry={() => void query.retry()}
      retryWeek={() => setReload((key) => key + 1)}
      history={history}
    />
  );

  return (
    renderHome?.({
      summary: content,
      refreshing: Boolean(ready?.refreshing),
      onRefresh: ready ? () => void refresh() : () => void query.retry(),
    }) ?? content
  );
}
