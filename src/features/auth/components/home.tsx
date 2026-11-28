import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/shared/components";

import { messages } from "../messages";

type HomeProps = {
  name: string;
  verifyError: string | null;
  verifying: boolean;
  onRetry: () => void;
  onSignOut: () => void;
};

export function Home({
  name,
  verifyError,
  verifying,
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
            disabled={verifying}
            onPress={onRetry}
          />
        </View>
      ) : null}

      <Button
        label={messages.signOut}
        variant="secondary"
        onPress={onSignOut}
      />
    </ScrollView>
  );
}
