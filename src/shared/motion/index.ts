import { useSyncExternalStore } from "react";
import { AccessibilityInfo, Easing, Platform } from "react-native";

/**
 * The app's motion language in one place: how long each kind of change takes
 * and how it moves. Movement explains a change (a tab, a selection, new
 * data); it never decorates, and it stops when the device asks for less.
 */
export const duration = {
  /** A press sinking and springing back. */
  press: 120,
  /** A selection moving: a filter, a switch. */
  select: 180,
  /** A small piece of the frame coming in or out (header action, card). */
  swap: 160,
  /** The content of a tab settling in. */
  tabContent: 300,
  /** Screens cross-fading on a tab change. */
  tabFade: 260,
  /** A list reordering after a filter. */
  list: 260,
  /** A part expanding or a sheet opening. */
  expand: 300,
  /** The frame appearing after the sign-in. */
  frame: 330,
  /** The coordinated entrance of a screen, at most. */
  entrance: 600,
} as const;

export const easing = {
  /** Moves between two resting places. */
  standard: Easing.bezier(0.2, 0, 0, 1),
  /** Arrives: quick at first, settling at the end. */
  enter: Easing.out(Easing.cubic),
  /** Leaves: gathers speed as it goes. */
  exit: Easing.in(Easing.quad),
} as const;

export const spring = {
  /** The tab bar's indicator gliding to the chosen tab. */
  indicator: { damping: 30, stiffness: 320, mass: 1 },
} as const;

/** Native driver where the platform has one (not on web). */
export const nativeDriver = Platform.OS !== "web";

// The device setting, read once and kept current.
let reduced = false;
const listeners = new Set<() => void>();
function setReduced(value: boolean) {
  reduced = value;
  listeners.forEach((listener) => listener());
}
void AccessibilityInfo.isReduceMotionEnabled()
  .then(setReduced)
  .catch(() => undefined);
AccessibilityInfo.addEventListener?.("reduceMotionChanged", setReduced);

/** The device asks for less motion, right now (for animation callbacks). */
export function prefersReducedMotion() {
  return reduced;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The device asks for less motion; re-renders when the setting changes. */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, prefersReducedMotion);
}

/** A duration, or none when the device asks for less motion. */
export function timed(ms: number) {
  return reduced ? 0 : ms;
}
