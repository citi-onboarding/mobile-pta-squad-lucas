import { router } from "expo-router";
import type { ReactNode } from "react";
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import { Button } from "@/shared/components";
import { initials } from "@/shared/utils";
import tokens from "@/styles/tokens.json";

import { messages } from "../messages";

export type HomeContent = {
  summary?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  onHome?: () => void;
};

type HomeProps = HomeContent & {
  name: string;
  verifyError: string | null;
  verifying: boolean;
  signingOut: boolean;
  onRetry: () => void;
  onSignOut: () => void;
};

const navPaths = {
  home: "M3 11 L12 3 L21 11 V21 H15 V14 H9 V21 H3 Z",
  risk: "M3 18 L9 12 L13 16 L21 7 M15 7 H21 V13",
  alerts: "M12 3 L22 21 H2 Z M12 9 V14 M12 17 V17.5",
  signOut: "M13 3 H20 V21 H13 M15 12 H3 M8 7 L3 12 L8 17",
};

function BottomAction({
  icon,
  label,
  selected = false,
  disabled = false,
  onPress,
}: {
  icon: keyof typeof navPaths;
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className="min-h-12 flex-1 items-center justify-center gap-1 rounded-md active:bg-homeBackground"
    >
      <Svg width={19} height={19} viewBox="0 0 24 24">
        <Path
          d={navPaths[icon]}
          fill="none"
          stroke={selected ? tokens.colors.accent : tokens.colors.homeMuted}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      <Text
        className={
          selected
            ? "font-semibold text-xs text-hero"
            : "font-sans text-xs text-homeMuted"
        }
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Home({
  name,
  verifyError,
  verifying,
  signingOut,
  onRetry,
  onSignOut,
  summary,
  refreshing = false,
  onRefresh,
  onHome,
}: HomeProps) {
  const insets = useSafeAreaInsets();
  const firstName = name.trim().split(/\s+/)[0];

  return (
    <View
      className="flex-1 bg-homeBackground"
      style={{ paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <View
        className="border-b border-surfaceBorder bg-surface"
        style={{ paddingTop: insets.top }}
      >
        <View className="mx-auto min-h-[72px] w-full max-w-[480px] flex-row items-center gap-3 px-4">
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel="DistriLux"
          >
            <Svg width={33} height={28} viewBox="0 0 47 40">
              <Path
                d="M14 0H32.5L47 14V26L33 40H14V31H0V25H14V15H0V9H14Z"
                fill={tokens.colors.hero}
              />
              <Path
                d="M20 12H25L30.5 20L25 28H20L25.5 20Z"
                fill={tokens.colors.accent}
              />
            </Svg>
          </View>
          <View className="flex-1">
            <Text className="font-sans text-xs text-homeMuted">
              {messages.greeting(firstName)}
            </Text>
            <Text
              accessibilityRole="header"
              className="font-semibold text-xl text-hero"
            >
              {messages.thisWeek}
            </Text>
          </View>
          <View className="h-9 w-9 items-center justify-center rounded-full bg-accent">
            <Text className="font-semibold text-xs text-hero">
              {initials(name)}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        testID="home-scroll-content"
        className="flex-1"
        alwaysBounceVertical={Boolean(onRefresh)}
        refreshControl={
          onRefresh && Platform.OS !== "web" ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={tokens.colors.hero}
              colors={[tokens.colors.hero]}
            />
          ) : undefined
        }
      >
        <View className="mx-auto w-full max-w-[480px] gap-3 px-4 py-3">
          <View
            accessibilityLiveRegion="polite"
            className={
              verifyError ? "gap-2 rounded-lg bg-surface p-4" : "hidden"
            }
          >
            {verifyError ? (
              <>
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
              </>
            ) : null}
          </View>
          {summary}
        </View>
      </ScrollView>

      <View
        className="border-t border-surfaceBorder bg-surface"
        style={{ paddingBottom: insets.bottom }}
      >
        <View className="mx-auto w-full max-w-[480px] flex-row gap-1 px-2 py-1">
          <BottomAction
            icon="home"
            label={messages.home}
            selected
            onPress={onHome}
          />
          <BottomAction
            icon="risk"
            label={messages.risk}
            disabled={signingOut}
            onPress={() => router.push("/churn-risk")}
          />
          <BottomAction icon="alerts" label={messages.alerts} disabled />
          <BottomAction
            icon="signOut"
            label={signingOut ? messages.signingOut : messages.signOut}
            disabled={signingOut}
            onPress={onSignOut}
          />
        </View>
      </View>
    </View>
  );
}
