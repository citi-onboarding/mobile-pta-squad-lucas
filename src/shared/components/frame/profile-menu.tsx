import { router } from "expo-router";
import { useContext, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptics } from "@/services/haptics";
import { requestSignOut } from "@/services/session";
import {
  duration,
  easing,
  nativeDriver,
  prefersReducedMotion,
  timed,
} from "@/shared/motion";

import { BiometricRow } from "../biometric-row";
import { Icon } from "../icon";
import { PlugSpinner } from "../plug-spinner";
import { ThemeScope, useElevation, useThemeColors } from "../theme";
import { DarkModeRow } from "../theme-toggle";
import { ANYONE, FrameContext } from "./context";
import { resetTabs } from "./tabs";

type ProfileMenuProps = { name: string; initials: string; role: string };

/**
 * The avatar in the header. A tap opens a small card under it with the
 * user's name and role, the dark mode switch and "Sair"; a tap outside or
 * "back" closes it.
 */
export function ProfileMenu({ name, initials, role }: ProfileMenuProps) {
  const avatar = useRef<View>(null);
  const [isOpen, setOpen] = useState(false);
  // Where the card sits: measured under the avatar once it is known, below
  // the header's usual place until then (and where nothing can be measured).
  const insets = useSafeAreaInsets();
  const [measured, setMeasured] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const anchor = measured ?? { top: insets.top + 56, right: 16 };
  const [shown] = useState(() => new Animated.Value(0));
  const { width } = useWindowDimensions();
  const themed = useThemeColors();
  const raised = useElevation("raised");
  // "Sair" was pressed: the card stays, saying "Saindo…", until the session
  // has really ended (the server is told first, which may take a moment).
  const [leaving, setLeaving] = useState(false);
  const publish = useContext(FrameContext);
  // With the fingerprint unlock on, "Sair" locks the app instead of ending
  // the session: the card says so to a screen reader.
  const [locksOnExit, setLocksOnExit] = useState(false);

  const open = () => {
    haptics.tap();
    avatar.current?.measureInWindow((x, y, w, h) => {
      setMeasured({ top: y + h + 8, right: width - (x + w) });
    });
    setOpen(true);
    // Less motion: the card is simply there.
    if (prefersReducedMotion()) {
      shown.setValue(1);
      return;
    }
    shown.setValue(0);
    Animated.timing(shown, {
      toValue: 1,
      duration: timed(duration.swap),
      easing: easing.enter,
      useNativeDriver: nativeDriver,
    }).start();
  };

  const close = (then?: () => void) => {
    // While signing out neither a tap outside nor "back" closes the card.
    if (leaving) return;
    // Less motion: the card is simply gone.
    if (prefersReducedMotion()) {
      shown.setValue(0);
      setOpen(false);
      then?.();
      return;
    }
    Animated.timing(shown, {
      toValue: 0,
      duration: timed(120),
      easing: easing.exit,
      useNativeDriver: nativeDriver,
    }).start(() => {
      setOpen(false);
      then?.();
    });
  };

  const signOut = () => {
    if (leaving) return;
    haptics.tap();
    setLeaving(true);
    void requestSignOut().finally(() => {
      // The session is gone: the card and the frame leave with it. The other
      // tabs stay mounted, so the frame is cleared for whoever holds it.
      shown.setValue(0);
      setOpen(false);
      setLeaving(false);
      publish?.(ANYONE, null);
      resetTabs();
      router.navigate("/");
    });
  };

  return (
    <>
      <Pressable
        ref={avatar}
        accessibilityRole="button"
        accessibilityLabel={`Perfil de ${name}`}
        accessibilityHint="Mostra seu nome, sua função, o modo escuro, a digital e a opção de sair"
        accessibilityState={{ expanded: isOpen }}
        onPress={open}
        hitSlop={6}
        className="ml-1 h-9 w-9 items-center justify-center rounded-full bg-amber active:opacity-80"
      >
        <Text className="font-bold text-meta text-navy">{initials}</Text>
      </Pressable>
      <Modal
        transparent
        visible={isOpen}
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => close()}
      >
        <ThemeScope fade className="flex-1">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fechar perfil"
            style={{ flex: 1 }}
            onPress={() => close()}
          >
            {isOpen ? (
              <Animated.View
                accessibilityViewIsModal
                style={{
                  position: "absolute",
                  top: anchor.top,
                  right: anchor.right,
                  width: 256,
                  opacity: shown,
                  transformOrigin: "top right",
                  transform: [
                    {
                      scale: shown.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.95, 1],
                      }),
                    },
                  ],
                }}
              >
                {/* Presses on the card stay on the card. */}
                <Pressable
                  accessible={false}
                  className="overflow-hidden rounded-card bg-raised"
                  style={raised}
                >
                  <View className="flex-row items-center gap-3 px-4 pb-3.5 pt-4">
                    <View className="h-10 w-10 items-center justify-center rounded-full bg-amber">
                      <Text className="font-bold text-meta text-navy">
                        {initials}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text
                        className="font-semibold text-headline text-ink"
                        numberOfLines={2}
                      >
                        {name}
                      </Text>
                      <Text className="font-medium text-meta text-ink-muted">
                        {role}
                      </Text>
                    </View>
                  </View>
                  <View className="mx-4 h-px bg-line-soft" />
                  <DarkModeRow />
                  <BiometricRow onLocksOnExitChange={setLocksOnExit} />
                  <View className="mx-4 h-px bg-line-soft" />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={leaving ? "Saindo…" : "Sair"}
                    accessibilityHint={
                      locksOnExit && !leaving
                        ? "O app fica bloqueado e abre com a digital"
                        : undefined
                    }
                    accessibilityState={{ disabled: leaving, busy: leaving }}
                    disabled={leaving}
                    onPress={signOut}
                    className="flex-row items-center gap-3 px-4 py-3.5 active:bg-sunken"
                  >
                    <View className="h-8 w-8 items-center justify-center">
                      {leaving ? (
                        <PlugSpinner size={22} color={themed.ink.muted} />
                      ) : (
                        <Icon
                          name="signOut"
                          size={20}
                          color={themed.danger.DEFAULT}
                        />
                      )}
                    </View>
                    <Text
                      className={`font-semibold text-body ${leaving ? "text-ink-muted" : "text-danger"}`}
                    >
                      {leaving ? "Saindo…" : "Sair"}
                    </Text>
                  </Pressable>
                </Pressable>
              </Animated.View>
            ) : null}
          </Pressable>
        </ThemeScope>
      </Modal>
    </>
  );
}
