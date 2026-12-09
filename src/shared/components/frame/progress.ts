import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Animated } from "react-native";

import {
  duration as durations,
  easing,
  nativeDriver,
  prefersReducedMotion,
  timed,
} from "@/shared/motion";

/** A value that runs 0 → 1 each time `key` changes (1 at once without motion). */
export function useChangeProgress(key: string, duration: number) {
  const [progress] = useState(() => new Animated.Value(1));
  const mounted = useRef(false);
  // Before paint, so the new value never shows a frame at full before fading.
  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (prefersReducedMotion() || duration === 0) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const motion = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: easing.enter,
      useNativeDriver: nativeDriver,
    });
    motion.start();
    return () => motion.stop();
  }, [key, duration, progress]);
  return progress;
}

/**
 * A text that changes in sequence, in place: the old one fades out quickly
 * and only then the new one fades in, so the two never overlap.
 */
export function useTextSwap(text: string) {
  const [shown, setShown] = useState(text);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    // The text on screen is the right one: bring it (back) to full. This is
    // the fade-in after a swap, and also covers a return to the same text
    // before the fade-out ended.
    if (text === shown) {
      const fadeIn = Animated.timing(opacity, {
        toValue: 1,
        duration: timed(durations.swap),
        easing: easing.enter,
        useNativeDriver: nativeDriver,
      });
      fadeIn.start();
      return () => fadeIn.stop();
    }
    const fadeOut = Animated.timing(opacity, {
      toValue: 0,
      duration: timed(120),
      easing: easing.exit,
      useNativeDriver: nativeDriver,
    });
    fadeOut.start(({ finished }) => {
      if (finished) setShown(text);
    });
    return () => fadeOut.stop();
  }, [text, shown, opacity]);

  return { shown, opacity };
}
