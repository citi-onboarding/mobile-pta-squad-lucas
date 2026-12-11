import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";

import {
  AppShell,
  BottomSheet,
  Button,
  Icon,
  type IconName,
  PressableScale,
  RefreshButton,
  SheetRow,
  Skeleton,
  useElevation,
  PullRefreshArea,
  useThemeColors,
  usePullRefresh,
} from "@/shared/components";
import type {
  ContractAlert,
  ContractAlertKind,
} from "@/shared/contract-alerts";
import { formatCalendarDate, formatFetchedAt } from "@/shared/utils";
import { radius } from "@/styles/tokens";

import { useAlerts } from "../hooks/use-alerts";
import { messages } from "../messages";

// The tone of each kind of alert; the kind is always named in text too.
const tone: Record<
  ContractAlertKind,
  { text: string; soft: string; dot: string; key: "danger" | "warning" }
> = {
  NOTICE_OVERDUE: {
    text: "text-danger",
    soft: "bg-danger-soft",
    dot: "bg-danger",
    key: "danger",
  },
  NOTIFY_BY: {
    text: "text-warning",
    soft: "bg-amber-soft",
    dot: "bg-amber",
    key: "warning",
  },
};

/**
 * Avisos (US-017): the contracts whose notice is late or due, most urgent
 * first, and the orders waiting in finance, which the portal cannot tell yet.
 */
export function AlertsScreen() {
  const { state, busy, retry, refresh } = useAlerts();
  const signedOut = state.status === "signedOut";
  const pulling = usePullRefresh(
    state.status === "ready" && state.refreshing,
    () => void refresh(),
    state.status === "ready",
  );
  // The contract in the detail sheet, kept while the sheet slides away.
  const [opened, setOpened] = useState<ContractAlert | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Without a session the sign-in lives on the home: go back to it.
  useEffect(() => {
    if (signedOut) router.navigate("/");
  }, [signedOut]);
  if (signedOut) return null;

  return (
    <AppShell
      title={messages.title}
      active="alerts"
      action={
        <RefreshButton
          tone="onNavy"
          accessibilityLabel={messages.refresh}
          busy={busy}
          onPress={state.status === "ready" ? refresh : retry}
        />
      }
    >
      <PullRefreshArea
        gesture={pulling.gesture}
        indicator={state.status === "ready" ? pulling.indicator : null}
        contentStyle={state.status === "ready" ? pulling.contentStyle : {}}
      >
        <ScrollView
          contentContainerClassName="gap-gutter px-screen pb-section pt-screen"
          {...(state.status === "ready" ? pulling.scrollProps : {})}
        >
          {state.status === "loading" ? (
            <LoadingAlerts />
          ) : state.status === "failed" ? (
            <StateCard icon="wifiOff" text={state.reason}>
              <Button
                label={messages.retry}
                variant="secondary"
                onPress={retry}
              />
            </StateCard>
          ) : (
            <>
              {/* Always mounted, so that a notice is announced when it shows. */}
              <View accessibilityLiveRegion="polite">
                {state.refreshError || !state.fresh ? (
                  <View className="rounded-card bg-amber-soft px-4 py-3">
                    <Text className="font-medium text-meta text-warning">
                      {state.refreshError
                        ? messages.refreshFailed(
                            state.refreshError,
                            formatFetchedAt(state.fetchedAt),
                          )
                        : messages.offline(formatFetchedAt(state.fetchedAt))}
                    </Text>
                  </View>
                ) : null}
              </View>
              <ContractAlerts
                alerts={state.data}
                onOpen={(alert) => {
                  setOpened(alert);
                  setSheetOpen(true);
                }}
              />
              <OrdersUnavailable />
            </>
          )}
        </ScrollView>
      </PullRefreshArea>
      <ContractSheet
        alert={opened}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </AppShell>
  );
}

function ContractAlerts({
  alerts,
  onOpen,
}: {
  alerts: ContractAlert[];
  onOpen: (alert: ContractAlert) => void;
}) {
  if (alerts.length === 0) {
    return <StateCard icon="check" text={messages.empty} />;
  }

  const groups = (["NOTICE_OVERDUE", "NOTIFY_BY"] as const)
    .map((kind) => ({ kind, items: alerts.filter((a) => a.kind === kind) }))
    .filter((group) => group.items.length > 0);

  return (
    <View className="gap-section">
      <Text className="px-1 font-semibold text-headline text-ink">
        {messages.summary(alerts.length)}
      </Text>
      {groups.map((group) => (
        <View key={group.kind} className="gap-2.5">
          <View className="flex-row items-center gap-2 px-1">
            <View className={`h-2 w-2 rounded-full ${tone[group.kind].dot}`} />
            <Text
              accessibilityRole="header"
              className="flex-1 font-semibold text-meta text-ink-soft"
            >
              {messages.group[group.kind]}
            </Text>
            <Text className="font-semibold text-meta tabular-nums text-ink-muted">
              {group.items.length}
            </Text>
          </View>
          {group.items.map((alert) => (
            <ContractCard
              key={alert.id}
              alert={alert}
              onOpen={() => onOpen(alert)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

function ContractCard({
  alert,
  onOpen,
}: {
  alert: ContractAlert;
  onOpen: () => void;
}) {
  const themed = useThemeColors();
  const card = useElevation("card");
  const style = tone[alert.kind];
  const relative = messages.relative(alert.daysUntilDeadline);
  const date = formatCalendarDate(alert.noticeDeadline);
  const deadline =
    alert.kind === "NOTIFY_BY"
      ? messages.notifyBy(date)
      : messages.deadline(date);
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${messages.group[alert.kind]}. ${messages.contract(alert.number)}, ${alert.customerName}. ${deadline}, ${relative}.`}
      accessibilityHint={messages.openDetail}
      onPress={onOpen}
      // The shadow goes on the moving box, rounded like the card.
      style={[{ borderRadius: parseInt(radius.card, 10) }, card]}
      className="flex-row gap-3 rounded-card bg-surface p-card"
    >
      <View
        className={`h-10 w-10 items-center justify-center rounded-control ${style.soft}`}
      >
        <Icon name="file" size={20} color={themed[style.key].DEFAULT} />
      </View>
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center justify-between gap-2">
          {/* The number alone, never cut: it is what tells the contracts
              apart; the icon already says it is a contract. */}
          <Text className="flex-1 font-bold text-headline tabular-nums text-ink">
            {alert.number}
          </Text>
          <Text
            className={`shrink-0 font-semibold text-caption tabular-nums ${style.text}`}
          >
            {relative}
          </Text>
        </View>
        <Text className="font-medium text-body text-ink-soft" numberOfLines={2}>
          {alert.customerName}
        </Text>
        <Text className="mt-1 font-medium text-meta tabular-nums text-ink-muted">
          {deadline}
        </Text>
      </View>
    </PressableScale>
  );
}

/** One contract alert in full, from the same API answer (read only). */
function ContractSheet({
  alert,
  open,
  onClose,
}: {
  alert: ContractAlert | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!alert) return null;
  const style = tone[alert.kind];
  const yesNo = (value: boolean) => (value ? "Sim" : "Não");
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={messages.contract(alert.number)}
      subtitle={`${alert.customerName} · ${alert.customerCode}`}
    >
      <View className="gap-1 rounded-card bg-background p-4">
        <Text className={`font-semibold text-meta ${style.text}`}>
          {messages.group[alert.kind]}
        </Text>
        <Text className="font-semibold text-headline tabular-nums text-ink">
          {messages.relative(alert.daysUntilDeadline)}
        </Text>
      </View>
      <View>
        <SheetRow
          label={messages.detail.deadline}
          value={formatCalendarDate(alert.noticeDeadline)}
          tone={style.text}
        />
        <SheetRow
          label={messages.detail.endDate}
          value={formatCalendarDate(alert.endDate)}
        />
        <SheetRow
          label={messages.detail.notice}
          value={messages.detail.noticeDays(alert.noticeDays)}
        />
        <SheetRow
          label={messages.detail.autoRenew}
          value={yesNo(alert.autoRenew)}
        />
        <SheetRow
          label={messages.detail.amendment}
          value={yesNo(alert.hasAmendment)}
        />
      </View>
    </BottomSheet>
  );
}

/** US-017's orders in finance: no data in the portal yet, said plainly. */
function OrdersUnavailable() {
  const themed = useThemeColors();
  return (
    <View className="flex-row gap-3 rounded-card border border-dashed border-line px-card py-3.5">
      <View className="h-10 w-10 items-center justify-center rounded-control bg-info-soft">
        <Icon name="receipt" size={20} color={themed.info.DEFAULT} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text className="font-semibold text-body text-ink-soft">
          {messages.ordersTitle}
        </Text>
        <Text className="font-sans text-meta text-ink-muted">
          {messages.ordersUnavailable}
        </Text>
      </View>
    </View>
  );
}

function StateCard({
  icon,
  text,
  children,
}: {
  icon: IconName;
  text: string;
  children?: React.ReactNode;
}) {
  const themed = useThemeColors();
  const card = useElevation("card");
  return (
    <View
      className="items-center gap-4 rounded-card bg-surface px-6 py-8"
      style={card}
    >
      <View className="h-14 w-14 items-center justify-center rounded-full bg-sunken">
        <Icon name={icon} size={26} color={themed.ink.muted} />
      </View>
      <Text className="text-center font-medium text-body text-ink-soft">
        {text}
      </Text>
      {children ? <View className="self-stretch">{children}</View> : null}
    </View>
  );
}

function LoadingAlerts() {
  const card = useElevation("card");
  return (
    <View
      accessible
      accessibilityLabel={messages.loading}
      accessibilityRole="progressbar"
      className="gap-2.5"
    >
      <Skeleton width={160} height={14} />
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          className="flex-row gap-3 rounded-card bg-surface p-card"
          style={card}
        >
          <Skeleton width={40} height={40} rounded="12px" />
          <View className="flex-1 gap-2">
            <Skeleton width="60%" height={16} />
            <Skeleton width="85%" height={14} />
            <Skeleton width="50%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}
