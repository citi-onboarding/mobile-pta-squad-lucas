import { useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/shared/components";

import { messages } from "../messages";

type SignInFormProps = {
  notice: string | null;
  pending: boolean;
  onSubmit: (email: string, password: string) => void;
};

const INPUT_CLASS =
  "min-h-12 rounded-md border border-brand bg-surface px-3 font-sans text-base text-ink";

export function SignInForm({ notice, pending, onSubmit }: SignInFormProps) {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  function submit() {
    const trimmed = email.trim();
    const missingEmail = trimmed === "";
    const missingPassword = password === "";
    setEmailError(missingEmail ? messages.emailRequired : null);
    setPasswordError(missingPassword ? messages.passwordRequired : null);
    if (missingEmail || missingPassword) return;
    onSubmit(trimmed, password);
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="grow justify-center gap-4 p-6"
      keyboardShouldPersistTaps="handled"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <Text className="font-semibold text-2xl text-ink">{messages.title}</Text>
      <Text className="font-sans text-base text-ink-muted">
        {messages.subtitle}
      </Text>

      <View className="gap-1">
        <Text className="font-medium text-sm text-ink">
          {messages.emailLabel}
        </Text>
        <TextInput
          accessibilityLabel={messages.emailLabel}
          autoCapitalize="none"
          autoCorrect={false}
          className={INPUT_CLASS}
          editable={!pending}
          keyboardType="email-address"
          onChangeText={setEmail}
          value={email}
        />
        {emailError ? (
          <Text
            accessibilityLiveRegion="polite"
            className="font-sans text-sm text-danger"
          >
            {emailError}
          </Text>
        ) : null}
      </View>

      <View className="gap-1">
        <Text className="font-medium text-sm text-ink">
          {messages.passwordLabel}
        </Text>
        <TextInput
          accessibilityLabel={messages.passwordLabel}
          autoCapitalize="none"
          autoCorrect={false}
          className={INPUT_CLASS}
          editable={!pending}
          onChangeText={setPassword}
          secureTextEntry
          value={password}
        />
        {passwordError ? (
          <Text
            accessibilityLiveRegion="polite"
            className="font-sans text-sm text-danger"
          >
            {passwordError}
          </Text>
        ) : null}
      </View>

      {notice && !pending ? (
        <Text
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          className="font-sans text-base text-danger"
        >
          {notice}
        </Text>
      ) : null}

      <Button
        label={pending ? messages.submitting : messages.submit}
        disabled={pending}
        onPress={submit}
      />
    </ScrollView>
  );
}
