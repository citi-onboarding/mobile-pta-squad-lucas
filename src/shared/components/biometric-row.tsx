import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { biometrics } from "@/services/biometrics";
import { haptics } from "@/services/haptics";
import { biometricPreference } from "@/services/storage";
import { colors } from "@/styles/tokens";

import { Icon } from "./icon";
import { SwitchTrack } from "./switch-track";
import { useSelectedTheme } from "./theme";

const messages = {
  notConfirmed: "Não foi possível confirmar a digital.",
  notSaved: "Não foi possível salvar a escolha.",
} as const;

/**
 * "Desbloqueio por digital" on the profile card. Off until the owner turns it
 * on, and turning it on reads the fingerprint first, so it is never on for a
 * reader that does not work. Turning it off asks for nothing. Hidden where
 * there is no reader or no fingerprint enrolled, and on web.
 */
export function BiometricRow() {
  const [available, setAvailable] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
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

  if (!available) return null;

  const toggle = async () => {
    if (confirming) return;
    haptics.select();
    setProblem(null);
    if (!enabled) {
      setConfirming(true);
      const outcome = await biometrics.authenticate();
      setConfirming(false);
      if (outcome !== "success") {
        // A cancel is the owner's choice; only a failure is worth a word.
        setProblem(outcome === "error" ? messages.notConfirmed : null);
        return;
      }
    }
    // The switch moves only once the device has kept the choice.
    const next = !enabled;
    try {
      await biometricPreference.write(next);
    } catch {
      setProblem(messages.notSaved);
      return;
    }
    setEnabled(next);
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
        {problem ? (
          <Text
            accessibilityLiveRegion="polite"
            className="ml-11 font-medium text-meta text-danger"
          >
            {problem}
          </Text>
        ) : null}
      </Pressable>
    </>
  );
}
