import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  findNodeHandle,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { haptics } from "@/services/haptics";
import {
  duration,
  easing,
  nativeDriver,
  prefersReducedMotion,
  timed,
} from "@/shared/motion";
import { colors } from "@/styles/tokens";

import { Icon } from "./icon";
import { ThemeScope, useElevation, useThemeColors } from "./theme";

type BottomSheetProps = {
  /** Shown while true; the sheet slides away before it unmounts. */
  open: boolean;
  onClose: () => void;
  title: string;
  /** A line under the title, such as the customer's code. */
  subtitle?: string;
  children: ReactNode;
};

// How far a drag must go down (or how fast) to close the sheet.
const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 900;

/**
 * Context for something on screen, rising from the bottom over a dimmed
 * screen. It closes by dragging it down, tapping outside, "Fechar" or the
 * Android "back"; the title takes the screen reader's focus when it opens.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const themed = useThemeColors();
  const raised = useElevation("raised");
  const [mounted, setMounted] = useState(open);
  const [lastOpen, setLastOpen] = useState(open);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) setMounted(true);
    // Less motion: nothing slides away, so it leaves at once.
    else if (prefersReducedMotion()) setMounted(false);
  }
  const [shown] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const heading = useRef<Text>(null);

  useEffect(() => {
    if (!mounted) return;
    // Less motion: the sheet is simply there, or simply gone.
    if (prefersReducedMotion()) {
      drag.setValue(0);
      shown.setValue(open ? 1 : 0);
      return;
    }
    if (open) {
      drag.setValue(0);
      Animated.timing(shown, {
        toValue: 1,
        duration: timed(duration.expand),
        easing: easing.enter,
        useNativeDriver: nativeDriver,
      }).start(() => {
        // The screen reader starts on the title (native only: on web the
        // Modal already moves the focus inside it).
        if (Platform.OS === "web" || !heading.current) return;
        const node = findNodeHandle(heading.current);
        if (node) AccessibilityInfo.setAccessibilityFocus(node);
      });
      return;
    }
    Animated.timing(shown, {
      toValue: 0,
      duration: timed(220),
      easing: easing.exit,
      useNativeDriver: nativeDriver,
    }).start(({ finished }) => {
      if (finished) setMounted(false);
    });
  }, [open, mounted, shown, drag]);

  const close = () => {
    haptics.tap();
    onClose();
  };

  // Dragging the sheet down follows the finger; letting go far or fast
  // enough closes it, otherwise it springs back.
  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY(6)
    .onUpdate((event) => drag.setValue(Math.max(0, event.translationY)))
    .onEnd((event) => {
      if (
        event.translationY > CLOSE_DISTANCE ||
        event.velocityY > CLOSE_VELOCITY
      ) {
        onClose();
        return;
      }
      Animated.spring(drag, {
        toValue: 0,
        damping: 26,
        stiffness: 300,
        useNativeDriver: nativeDriver,
      }).start();
    });

  if (!mounted) return null;

  const offscreen = Math.min(height * 0.9, 640);
  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* Gestures inside a Modal need their own root on Android. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeScope fade className="flex-1 justify-end">
          <Animated.View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: colors.scrim,
              opacity: shown.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 0.45],
              }),
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              style={{ flex: 1 }}
              onPress={close}
            />
          </Animated.View>
          <Animated.View
            accessibilityViewIsModal
            style={{
              width: "100%",
              maxWidth: 600,
              alignSelf: "center",
              maxHeight: height * 0.85,
              transform: [
                {
                  translateY: Animated.add(
                    shown.interpolate({
                      inputRange: [0, 1],
                      outputRange: [offscreen, 0],
                    }),
                    drag,
                  ),
                },
              ],
            }}
          >
            <View
              className="rounded-t-sheet bg-raised"
              style={[raised, { paddingBottom: insets.bottom + 16 }]}
            >
              <GestureDetector gesture={pan}>
                <View className="gap-3 px-5 pb-3 pt-2.5">
                  <View
                    className="h-1 w-10 self-center rounded-full"
                    style={{ backgroundColor: themed.line.DEFAULT }}
                  />
                  <View className="flex-row items-start gap-3">
                    <View className="flex-1 gap-0.5">
                      <Text
                        ref={heading}
                        accessibilityRole="header"
                        className="font-bold text-title text-ink"
                      >
                        {title}
                      </Text>
                      {subtitle ? (
                        <Text className="font-medium text-meta text-ink-muted">
                          {subtitle}
                        </Text>
                      ) : null}
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Fechar"
                      hitSlop={8}
                      onPress={close}
                      className="h-9 w-9 items-center justify-center rounded-full bg-sunken active:opacity-70"
                    >
                      <Icon name="close" size={18} color={themed.ink.soft} />
                    </Pressable>
                  </View>
                </View>
              </GestureDetector>
              <ScrollView
                bounces={false}
                contentContainerClassName="gap-4 px-5 pt-1"
              >
                {children}
              </ScrollView>
            </View>
          </Animated.View>
        </ThemeScope>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** A label and its value, one row of a sheet's facts. */
export function SheetRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  /** Class of the value's color, when it carries a state. */
  tone?: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="flex-row items-baseline justify-between gap-4 border-b border-line-soft py-3"
    >
      <Text className="font-medium text-body text-ink-muted">{label}</Text>
      <Text
        className={`flex-1 text-right font-semibold text-body tabular-nums ${tone ?? "text-ink"}`}
      >
        {value}
      </Text>
    </View>
  );
}
