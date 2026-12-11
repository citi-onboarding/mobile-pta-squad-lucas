import { type ReactNode, useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import {
  BrandWordmark,
  Button,
  Icon,
  type IconName,
} from "@/shared/components";
import { colors } from "@/styles/tokens";

import { messages } from "../messages";

import { PlugScene3D } from "./plug-scene-3d/plug-scene-3d";
import type { ContactPoint } from "./connection-cover";

type SignInFormProps = {
  notice: string | null;
  pending: boolean;
  onSubmit: (email: string, password: string) => void;
  /** The session was accepted: play the plug connection. */
  connecting?: boolean;
  onArm?: (point: ContactPoint) => void;
  onContact?: () => void;
  onConnected?: () => void;
  /**
   * A stored session waiting for the fingerprint: the card asks for it in
   * place of the fields, over the same scene.
   */
  locked?: {
    name: string;
    unlocking: boolean;
    onUnlock: () => void;
    onOtherAccount: () => void;
  };
};

const nothing = () => undefined;

/**
 * The sign-in over the 3D scene: a raised card lit from the scene above (an
 * amber rim on its top edge), fields with their icon, and an amber glow under
 * "Entrar".
 */
export function SignInForm({
  notice,
  pending,
  onSubmit,
  connecting = false,
  onArm = nothing,
  onContact = nothing,
  onConnected = nothing,
  locked,
}: SignInFormProps) {
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const passwordInput = useRef<TextInput>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [face, setFace] = useState({ width: 0, height: 0 });
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  function submit() {
    const trimmed = email.trim();
    const missingEmail = trimmed === "";
    const missingPassword = password === "";
    setEmailError(missingEmail ? messages.emailRequired : null);
    setPasswordError(missingPassword ? messages.passwordRequired : null);
    if (missingEmail || missingPassword) return;
    // The scene is the answer to "Entrar": the keyboard goes away and the
    // scene comes back into view, so the connection plays where it is seen.
    Keyboard.dismiss();
    scroll.current?.scrollTo({ y: 0, animated: true });
    onSubmit(trimmed, password);
  }

  return (
    <ScrollView
      ref={scroll}
      className="flex-1 bg-navy-deep"
      contentContainerClassName="grow"
      keyboardShouldPersistTaps="handled"
    >
      <View>
        <PlugScene3D
          busy={pending}
          connecting={connecting}
          onArm={onArm}
          onContact={onContact}
          onConnected={onConnected}
        />
        {/* The scene fades into the floor under the card. */}
        <View
          pointerEvents="none"
          className="absolute bottom-0 left-0 right-0 h-20"
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="scene-floor" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.navy.deep} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.navy.deep} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#scene-floor)" />
          </Svg>
        </View>
        <View
          className="absolute left-6"
          style={{ top: insets.top + 18 }}
          pointerEvents="none"
        >
          <BrandWordmark width={150} />
        </View>
      </View>

      <View className="-mt-10 grow" style={{ paddingBottom: insets.bottom }}>
        <View
          className="mx-4 rounded-[32px] border border-surface"
          style={{
            elevation: 18,
            shadowColor: colors.navy.deep,
            shadowOpacity: 0.5,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
          }}
        >
          {/* The card's face: white, cooling towards the bottom. Sized from
              its layout: on Android a "100%" Svg keeps its first size when
              the card grows (a message appears). White underneath, so a stale frame never shows a hole. */}
          <View
            testID="sign-in-card-face"
            className="absolute inset-0 overflow-hidden rounded-[32px] bg-surface"
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              setFace((current) =>
                current.width === width && current.height === height
                  ? current
                  : { width, height },
              );
            }}
          >
            <Svg
              testID="sign-in-card-art"
              width={face.width}
              height={face.height}
            >
              <Defs>
                <LinearGradient id="card-face" x1="0" y1="0" x2="0.35" y2="1">
                  <Stop offset="0" stopColor={colors.surface} />
                  <Stop offset="1" stopColor={colors.line.DEFAULT} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#card-face)" />
            </Svg>
          </View>
          {/* The rim lit by the scene above. */}
          <View
            pointerEvents="none"
            className="absolute -top-px left-8 right-8 h-[3px]"
          >
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="card-rim" x1="0" y1="0" x2="1" y2="0">
                  <Stop
                    offset="0"
                    stopColor={colors.amber.DEFAULT}
                    stopOpacity={0}
                  />
                  <Stop
                    offset="0.5"
                    stopColor={colors.amber.DEFAULT}
                    stopOpacity={0.95}
                  />
                  <Stop
                    offset="1"
                    stopColor={colors.amber.DEFAULT}
                    stopOpacity={0}
                  />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" rx={1.5} fill="url(#card-rim)" />
            </Svg>
          </View>

          <View className="gap-5 px-6 pb-7 pt-8">
            {locked ? (
              <LockedPanel {...locked} />
            ) : (
              <>
                <View className="gap-1">
                  <Text className="font-bold text-3xl text-ink">
                    {messages.title}
                  </Text>
                  <Text className="font-sans text-base text-ink-muted">
                    {messages.subtitle}
                  </Text>
                </View>

                <Field
                  label={messages.emailLabel}
                  icon="mail"
                  error={emailError}
                >
                  <TextInput
                    accessibilityLabel={messages.emailLabel}
                    autoCapitalize="none"
                    autoComplete="email"
                    autoCorrect={false}
                    className="flex-1 font-sans text-base text-ink"
                    editable={!pending}
                    keyboardType="email-address"
                    onChangeText={setEmail}
                    onSubmitEditing={() => passwordInput.current?.focus()}
                    placeholder={messages.emailPlaceholder}
                    placeholderTextColor={colors.ink.muted}
                    returnKeyType="next"
                    submitBehavior="submit"
                    textContentType="username"
                    value={email}
                  />
                </Field>

                <Field
                  label={messages.passwordLabel}
                  icon="lock"
                  error={passwordError}
                  trailing={
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        showPassword
                          ? messages.hidePassword
                          : messages.showPassword
                      }
                      hitSlop={12}
                      onPress={() => setShowPassword((shown) => !shown)}
                    >
                      <Icon
                        name={showPassword ? "eyeOff" : "eye"}
                        color={colors.ink.soft}
                      />
                    </Pressable>
                  }
                >
                  <TextInput
                    ref={passwordInput}
                    accessibilityLabel={messages.passwordLabel}
                    autoCapitalize="none"
                    autoComplete="current-password"
                    autoCorrect={false}
                    className="flex-1 font-sans text-base text-ink"
                    editable={!pending}
                    onChangeText={setPassword}
                    onSubmitEditing={submit}
                    placeholder={messages.passwordPlaceholder}
                    placeholderTextColor={colors.ink.muted}
                    returnKeyType="go"
                    secureTextEntry={!showPassword}
                    textContentType="password"
                    value={password}
                  />
                </Field>

                {notice && !pending ? (
                  <Text
                    accessibilityLiveRegion="polite"
                    accessibilityRole="alert"
                    className="font-sans text-base text-danger"
                  >
                    {notice}
                  </Text>
                ) : null}

                {/* "Entrar" with the scene's amber light under it. */}
                <View className="mt-1">
                  <View
                    pointerEvents="none"
                    className="absolute -bottom-1 left-6 right-6 h-2"
                    style={{
                      elevation: 10,
                      shadowColor: colors.amber.DEFAULT,
                      shadowOpacity: 0.9,
                      shadowRadius: 10,
                      shadowOffset: { width: 0, height: 4 },
                    }}
                  >
                    <Svg width="100%" height="100%">
                      <Defs>
                        <LinearGradient
                          id="button-glow"
                          x1="0"
                          y1="0"
                          x2="1"
                          y2="0"
                        >
                          <Stop
                            offset="0"
                            stopColor={colors.amber.DEFAULT}
                            stopOpacity={0}
                          />
                          <Stop
                            offset="0.5"
                            stopColor={colors.amber.DEFAULT}
                            stopOpacity={0.9}
                          />
                          <Stop
                            offset="1"
                            stopColor={colors.amber.DEFAULT}
                            stopOpacity={0}
                          />
                        </LinearGradient>
                      </Defs>
                      <Rect
                        width="100%"
                        height="100%"
                        rx={4}
                        fill="url(#button-glow)"
                      />
                    </Svg>
                  </View>
                  <Button
                    label={pending ? messages.submitting : messages.submit}
                    disabled={pending}
                    onPress={submit}
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

function LockedPanel({
  name,
  unlocking,
  onUnlock,
  onOtherAccount,
}: NonNullable<SignInFormProps["locked"]>) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return (
    <>
      <View className="gap-1">
        <Text className="font-bold text-3xl text-ink">
          {messages.lockedGreeting(first)}
        </Text>
        <Text className="font-sans text-base text-ink-muted">
          {messages.lockedHint}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={messages.unlock}
        accessibilityState={{ disabled: unlocking, busy: unlocking }}
        disabled={unlocking}
        onPress={onUnlock}
        className={`min-h-12 flex-row items-center justify-center gap-2 rounded-md bg-brand px-5 py-3 active:bg-brand-dark ${
          unlocking ? "opacity-50" : ""
        }`}
      >
        <Icon name="fingerprint" color={colors.ink.inverse} />
        <Text className="font-medium text-base text-ink-inverse">
          {messages.unlock}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={messages.otherAccount}
        onPress={onOtherAccount}
        className="min-h-12 items-center justify-center rounded-md border border-brand bg-surface px-5 py-3 active:bg-background"
      >
        <Text className="font-medium text-base text-brand">
          {messages.otherAccount}
        </Text>
      </Pressable>
    </>
  );
}

function Field({
  label,
  icon,
  error,
  trailing,
  children,
}: {
  label: string;
  icon: IconName;
  error: string | null;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View className="gap-2">
      <Text className="font-semibold text-sm text-ink">{label}</Text>
      <View
        className={`min-h-[56px] flex-row items-center gap-3 rounded-2xl border bg-background px-4 ${
          error ? "border-danger" : "border-line"
        }`}
      >
        <Icon name={icon} color={colors.ink.soft} />
        {children}
        {trailing}
      </View>
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          className="font-sans text-sm text-danger"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
