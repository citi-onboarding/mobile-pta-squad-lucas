import { useEffect, useRef, useState } from "react";
import { Animated, Easing } from "react-native";

import { onSessionRejected, onSignedOut } from "@/services/session";
import { duration, nativeDriver, prefersReducedMotion } from "@/shared/motion";

// The home comes alive once per session: coming back to the tab, or new
// numbers after a refresh, never replay the entrance.
let introPlayed = false;
const replay = () => {
  introPlayed = false;
};
onSignedOut(replay);
onSessionRejected(replay);

/**
 * The entrance's clock, 0 → 1 over `duration.entrance`, started when the
 * numbers are on screen. Already 1 when the entrance was played (or the
 * device asks for less motion). `fresh` says whether this mount plays it.
 */
export function useIntro(ready: boolean) {
  const [fresh] = useState(() => !introPlayed);
  const [progress] = useState(() => new Animated.Value(introPlayed ? 1 : 0));

  useEffect(() => {
    if (!ready || introPlayed) return;
    introPlayed = true;
    if (prefersReducedMotion()) {
      progress.setValue(1);
      return;
    }
    const motion = Animated.timing(progress, {
      toValue: 1,
      duration: duration.entrance,
      easing: Easing.linear,
      useNativeDriver: nativeDriver,
    });
    motion.start();
  }, [ready, progress]);

  return { progress, fresh };
}

/**
 * A part of the entrance: `from` → `to` between `start` and `end` of the
 * clock, decelerating. Eased by points, since the native driver takes no
 * easing inside an interpolation.
 */
export function stage(
  progress: Animated.Value,
  start: number,
  end: number,
  from = 0,
  to = 1,
) {
  const span = end - start;
  const at = (fraction: number) => from + (to - from) * fraction;
  return progress.interpolate({
    inputRange: [start, start + span * 0.25, start + span * 0.5, end],
    outputRange: [at(0), at(0.55), at(0.85), at(1)],
    extrapolate: "clamp",
  });
}

/**
 * A number that runs to `target`: from zero in the entrance (after
 * `delay`), from the last value when new data arrives, at once without
 * motion. The real value is always the target; only the shown text moves.
 */
export function useCountUp(target: number, entrance: boolean, delay = 0) {
  const [shown, setShown] = useState(
    entrance && !prefersReducedMotion() ? 0 : target,
  );
  const [value] = useState(() => new Animated.Value(shown));
  const last = useRef(shown);

  useEffect(() => {
    const id = value.addListener(({ value: v }) => setShown(Math.round(v)));
    return () => value.removeListener(id);
  }, [value]);

  useEffect(() => {
    if (last.current === target) return;
    const first = last.current === 0 && entrance;
    last.current = target;
    if (prefersReducedMotion()) {
      value.setValue(target);
      return;
    }
    const motion = Animated.timing(value, {
      toValue: target,
      duration: first ? 520 : 420,
      delay: first ? delay : 0,
      easing: Easing.out(Easing.cubic),
      // Text is not a native prop: this one runs on the JS thread.
      useNativeDriver: false,
    });
    motion.start();
    return () => motion.stop();
  }, [target, entrance, delay, value]);

  return shown;
}

/**
 * The filled share of a bar (0 to 1): grows from zero in the entrance, one
 * bar after another (`delay`); later moves only by the difference.
 */
export function useBarFill(fraction: number, entrance: boolean, delay = 0) {
  const start = entrance && !prefersReducedMotion() ? 0 : fraction;
  const [fill] = useState(() => new Animated.Value(start));
  const last = useRef(start);

  useEffect(() => {
    if (last.current === fraction) return;
    const first = last.current === 0 && entrance;
    last.current = fraction;
    if (prefersReducedMotion()) {
      fill.setValue(fraction);
      return;
    }
    const motion = Animated.timing(fill, {
      toValue: fraction,
      duration: first ? 460 : 400,
      delay: first ? delay : 0,
      easing: Easing.out(Easing.cubic),
      // Width is layout: not on the native driver.
      useNativeDriver: false,
    });
    motion.start();
    return () => motion.stop();
  }, [fraction, entrance, delay, fill]);

  return fill.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });
}
