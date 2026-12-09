import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

// Short vibrations that confirm a touch. A device API, so it lives at the
// boundary; on web, and if the device refuses, nothing happens.
const run = (feedback: () => Promise<void>) => {
  if (Platform.OS === "web") return;
  void feedback().catch(() => undefined);
};

export const haptics = {
  /** A light tap: pressing a card or a button. */
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A change of selection: a tab or a filter. */
  select: () => run(() => Haptics.selectionAsync()),
  /** Something worked: the sign-in connected. */
  success: () =>
    run(() =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    ),
};
