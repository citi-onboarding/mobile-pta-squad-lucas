import { Animated, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandSymbol } from "../brand";

import type { FrameProps } from "./context";
import { ProfileMenu } from "./profile-menu";
import { useChangeProgress, useTextSwap } from "./progress";
import { useSessionUser } from "./session-user";

/**
 * The navy header: the brand, the greeting and the screen title on the left;
 * the screen's own action and the profile on the right.
 */
export function FrameHeader({ title, active, action }: FrameProps) {
  const insets = useSafeAreaInsets();
  const user = useSessionUser();
  const { shown, opacity } = useTextSwap(title);
  const actionIn = useChangeProgress(active, 280);

  return (
    <View
      className="flex-row items-center gap-1 pb-5 pl-5 pr-4"
      style={{ paddingTop: insets.top + 12 }}
    >
      <BrandSymbol size={26} />
      <View className="ml-3 flex-1">
        <Text className="font-medium text-meta text-navy-subtle">
          {user.firstName ? `Olá, ${user.firstName}` : " "}
        </Text>
        <Animated.View style={{ opacity }}>
          <Text
            accessibilityRole="header"
            className="font-bold text-title text-ink-inverse"
            numberOfLines={1}
            // Narrow phones: the name shrinks a little before it is cut.
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {shown}
          </Text>
        </Animated.View>
      </View>
      <Animated.View style={{ opacity: actionIn }}>{action}</Animated.View>
      <ProfileMenu {...user} />
    </View>
  );
}
