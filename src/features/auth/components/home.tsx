import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";

import {
  AppShell,
  Button,
  PullRefreshArea,
  RefreshButton,
  usePullRefresh,
} from "@/shared/components";

import { space } from "@/styles/tokens";

import { messages } from "../messages";

/** What the route composes into Início: the week's summary (S3-03). */
export type HomeContent = {
  summary?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
};

type HomeProps = HomeContent & {
  verifyError: string | null;
  verifying: boolean;
  signingOut: boolean;
  onRetry: () => void;
};

const nothing = () => undefined;

export function Home({
  verifyError,
  verifying,
  signingOut,
  onRetry,
  summary,
  refreshing = false,
  onRefresh,
}: HomeProps) {
  const pulling = usePullRefresh(
    refreshing,
    onRefresh ?? nothing,
    Boolean(onRefresh),
  );

  return (
    <AppShell
      title={messages.homeTitle}
      active="home"
      // Header action next to the title, like Risco and Avisos.
      action={
        onRefresh ? (
          <RefreshButton
            tone="onNavy"
            accessibilityLabel={messages.refresh}
            busy={refreshing}
            onPress={onRefresh}
          />
        ) : undefined
      }
    >
      <PullRefreshArea
        gesture={pulling.gesture}
        indicator={pulling.indicator}
        contentStyle={pulling.contentStyle}
      >
        <ScrollView
          testID="home-scroll-content"
          className="flex-1"
          contentContainerClassName="gap-gutter px-screen pb-section pt-screen"
          {...pulling.scrollProps}
        >
          {/* Always mounted, so that the notice is announced when it shows up. */}
          <View
            accessibilityLiveRegion="polite"
            // Empty, it takes no room: no gap of its own above the summary.
            style={verifyError ? undefined : { marginBottom: -space.gutter }}
          >
            {verifyError ? (
              <View className="gap-2 rounded-card bg-surface p-card">
                {verifying ? null : (
                  <>
                    <Text className="font-medium text-body text-warning">
                      {messages.unverified}
                    </Text>
                    <Text className="font-sans text-body text-ink">
                      {verifyError}
                    </Text>
                  </>
                )}
                <Button
                  label={verifying ? messages.retrying : messages.retry}
                  variant="secondary"
                  disabled={verifying || signingOut}
                  onPress={onRetry}
                />
              </View>
            ) : null}
          </View>

          {summary}
        </ScrollView>
      </PullRefreshArea>
    </AppShell>
  );
}
