import { vars } from "nativewind";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Animated, Easing, Platform, View } from "react-native";

import { themePreference } from "@/services/storage";
import { prefersReducedMotion } from "@/shared/motion";
import {
  type Colors,
  type Elevation,
  shadows,
  type Theme,
  themeColors,
  themeVariables,
} from "@/styles/tokens";

type ThemeValue = {
  theme: Theme;
  toggle: () => void;
  /** 1 right after a switch, fading to 0: the veil over the new theme. */
  veil: Animated.Value;
};

const ThemeContext = createContext<ThemeValue>({
  theme: "light",
  toggle: () => undefined,
  veil: new Animated.Value(0),
});

// The veil starts this opaque and fades out, so the switch reads as a fade.
const VEIL_START = 0.75;
const VEIL_MS = 280;

// The variables of each theme, built once.
const scopes: Record<Theme, ReturnType<typeof vars>> = {
  light: vars(themeVariables.light),
  dark: vars(themeVariables.dark),
};

/**
 * The theme of the signed-in screens: light the first time, then the last
 * one chosen on the device.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [veil] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let live = true;
    void themePreference.read().then((saved) => {
      if (live && saved) setTheme(saved);
    });
    return () => {
      live = false;
    };
  }, []);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      void themePreference.write(next);
      return next;
    });
    // The new theme is in place at once; a veil of its background color
    // fades away over it. With less motion the switch is immediate.
    if (prefersReducedMotion()) return;
    veil.setValue(VEIL_START);
    Animated.timing(veil, {
      toValue: 0,
      duration: VEIL_MS,
      easing: Easing.out(Easing.ease),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [veil]);

  const value = useMemo(() => ({ theme, toggle, veil }), [theme, toggle, veil]);
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/** The chosen theme and the switch between light and dark. */
export function useTheme() {
  return useContext(ThemeContext);
}

/** Raw colors of the chosen theme, for props that take no className. */
export function useThemeColors(): Colors {
  return themeColors[useContext(ThemeContext).theme];
}

/** The shadow of an elevation in the chosen theme, as a style. */
export function useElevation(level: Elevation): { boxShadow: string } {
  return { boxShadow: shadows[useContext(ThemeContext).theme][level] };
}

/**
 * Applies a theme's colors to everything inside it: the classes of the
 * themed tokens (`bg-surface`, `text-ink`…) read these variables. `theme`
 * defaults to the chosen one; a portal such as a Modal needs its own scope,
 * since on web the variables do not cross it.
 */
export function ThemeScope({
  theme,
  className,
  fade = false,
  children,
}: {
  theme?: Theme;
  className?: string;
  /** Shows the fade of a theme switch over its content. */
  fade?: boolean;
  children: ReactNode;
}) {
  const { theme: chosen, veil } = useContext(ThemeContext);
  return (
    <View className={className} style={scopes[theme ?? chosen]}>
      {children}
      {fade ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            opacity: veil,
            backgroundColor: themeColors[chosen].background,
          }}
        />
      ) : null}
    </View>
  );
}
