import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { biometrics } from "@/services/biometrics";
import { haptics } from "@/services/haptics";
import { biometricPreference } from "@/services/storage";
import { colors } from "@/styles/tokens";

import { Icon } from "./icon";
import { SwitchTrack } from "./switch-track";
import { useSelectedTheme } from "./theme";

/**
 * "Desbloqueio por digital" on the profile card. Off until the owner turns it
 * on, and turning it on reads the fingerprint first, so it is never on for a
 * reader that does not work. Turning it off asks for nothing. Hidden where
 * there is no reader or no fingerprint enrolled, and on web.
 */
export function BiometricRow({
  onLocksOnExitChange,
}: {
  /** Whether "Sair" now locks the app (the switch is offered and on). */
  onLocksOnExitChange?: (locks: boolean) => void;
}) {
  const [available, setAvailable] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  // Navy on the light amber tile; white on the dark one, where navy disappears.
  const dark = useSelectedTheme() === "dark";

  useEffect(() => {
    let current = true;
    void Promise.all([
      biometrics.isAvailable(),
      biometricPreference.read(),
    ]).then(([reader, on]) => {
      if (!current) return;
      setAvailable(reader);
      setEnabled(on);
    });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    onLocksOnExitChange?.(available && enabled);
  }, [available, enabled, onLocksOnExitChange]);

  if (!available) return null;

  const toggle = async () => {
    if (confirming) return;
    haptics.select();
    setFailed(false);
    if (enabled) {
      setEnabled(false);
      await biometricPreference.write(false);
      return;
    }
    setConfirming(true);
    const outcome = await biometrics.authenticate();
    setConfirming(false);
    if (outcome !== "success") {
      // A cancel is the owner's choice; only a failure is worth a word.
      setFailed(outcome === "error");
      return;
    }
    setEnabled(true);
    await biometricPreference.write(true);
  };

  return (
    <>
      <View className="mx-4 h-px bg-line-soft" />
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Desbloqueio por digital"
        accessibilityHint="Pede a digital ao abrir o app"
        accessibilityState={{
          checked: enabled,
          disabled: confirming,
          busy: confirming,
        }}
        aria-checked={enabled}
        disabled={confirming}
        onPress={() => void toggle()}
        className={`gap-1 px-4 py-3 active:bg-sunken ${confirming ? "opacity-60" : ""}`}
      >
        <View className="flex-row items-center gap-3">
          <View className="h-8 w-8 items-center justify-center rounded-md bg-amber-soft">
            <Icon
              name="fingerprint"
              size={20}
              color={dark ? colors.surface : colors.navy.DEFAULT}
            />
          </View>
          <Text className="flex-1 font-medium text-body text-ink">
            Desbloqueio por digital
          </Text>
          <SwitchTrack on={enabled} />
        </View>
        {failed ? (
          <Text
            accessibilityLiveRegion="polite"
            className="ml-11 font-medium text-meta text-danger"
          >
            Não foi possível confirmar a digital.
          </Text>
        ) : null}
      </Pressable>
    </>
  );
}
