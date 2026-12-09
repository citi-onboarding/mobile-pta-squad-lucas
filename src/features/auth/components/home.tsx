import type { ReactNode } from "react";
import { Platform, RefreshControl, ScrollView, Text, View } from "react-native";

import { AppShell, Button } from "@/shared/components";

import { messages } from "../messages";

/** What the route composes into Início: the week's summary (S3-03). */
export type HomeContent = {
  summary?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  onHome?: () => void;
};

type HomeProps = HomeContent & {
  verifyError: string | null;
  verifying: boolean;
  signingOut: boolean;
  onRetry: () => void;
  onSignOut: () => void;
};

export function Home({
  verifyError,
  verifying,
  signingOut,
  onRetry,
  onSignOut,
  summary,
  refreshing = false,
  onRefresh,
}: HomeProps) {
  return (
    <AppShell title={messages.homeTitle} active="home">
      <ScrollView
        testID="home-scroll-content"
        contentContainerClassName="grow gap-4 p-6"
        refreshControl={
          onRefresh && Platform.OS !== "web" ? (
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          ) : undefined
        }
      >
        {/* Always mounted, so that the notice is announced when it shows up. */}
        <View accessibilityLiveRegion="polite">
          {verifyError ? (
            <View className="gap-2 rounded-lg bg-surface p-4">
              {verifying ? null : (
                <>
                  <Text className="font-medium text-base text-warning">
                    {messages.unverified}
                  </Text>
                  <Text className="font-sans text-base text-ink">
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

        <Button
          label={signingOut ? messages.signingOut : messages.signOut}
          variant="secondary"
          disabled={signingOut}
          onPress={onSignOut}
        />
      </ScrollView>
    </AppShell>
  );
}
