import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/shared/components";

import { messages } from "../messages";

type HomeProps = {
  name: string;
  verifyError: string | null;
  verifying: boolean;
  signingOut: boolean;
  onRetry: () => void;
  onSignOut: () => void;
};

export function Home({
  name,
  verifyError,
  verifying,
  signingOut,
  onRetry,
  onSignOut,
}: HomeProps) {
  const insets = useSafeAreaInsets();
  const firstName = name.trim().split(/\s+/)[0];

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow justify-center gap-4 p-6"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <Text className="font-semibold text-2xl text-ink">
        {messages.greeting(firstName)}
      </Text>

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

      {/* Temporary entry point; the S3-03 home card replaces it. */}
      <Button
        label={messages.churnRisk}
        variant="secondary"
        disabled={signingOut}
        onPress={() => router.push("/churn-risk")}
      />

      <Button
        label={signingOut ? messages.signingOut : messages.signOut}
        variant="secondary"
        disabled={signingOut}
        onPress={onSignOut}
      />
    </ScrollView>
  );
}
