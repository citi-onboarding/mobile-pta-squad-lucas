import { vars } from "nativewind";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  /** The theme on screen. */
  theme: Theme;
  toggle: () => void;
  /** The veil that hides the switch: 0 clear, 1 covering the screen. */
  veil: Animated.Value;
};

const ThemeContext = createContext<ThemeValue>({
  theme: "light",
  toggle: () => undefined,
  veil: new Animated.Value(0),
});

// A switch closes the veil over the old theme, changes the theme behind it
// and opens it again: a fade through the new background, never a cut.
const VEIL_IN_MS = 140;
const VEIL_OUT_MS = 260;

// The theme the manager chose, ahead of the one on screen while a switch
// fades. Apart from the rest so that choosing re-renders only what shows the
// choice (the switch and the veil), not every screen, while the veil closes.
const ChoiceContext = createContext<Theme>("light");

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
  const [selected, setSelected] = useState<Theme>("light");
  const choice = useRef<Theme>("light");
  const [veil] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let live = true;
    void themePreference.read().then((saved) => {
      if (live && saved) {
        choice.current = saved;
        setTheme(saved);
        setSelected(saved);
      }
    });
    return () => {
      live = false;
    };
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = choice.current === "dark" ? "light" : "dark";
    choice.current = next;
    setSelected(next);
    void themePreference.write(next);
    // Less motion: the switch is immediate.
    if (prefersReducedMotion()) {
      setTheme(next);
      return;
    }
    const driver = Platform.OS !== "web";
    Animated.timing(veil, {
      toValue: 1,
      duration: VEIL_IN_MS,
      easing: Easing.in(Easing.ease),
      useNativeDriver: driver,
    }).start(() => {
      setTheme(next);
      // The new theme renders under the closed veil; it opens only after that
      // work, so the fade out never stalls half way.
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          Animated.timing(veil, {
            toValue: 0,
            duration: VEIL_OUT_MS,
            easing: Easing.out(Easing.ease),
            useNativeDriver: driver,
          }).start(),
        ),
      );
    });
  }, [veil]);

  const value = useMemo(() => ({ theme, toggle, veil }), [theme, toggle, veil]);
  return (
    <ThemeContext.Provider value={value}>
      <ChoiceContext.Provider value={selected}>
        {children}
      </ChoiceContext.Provider>
    </ThemeContext.Provider>
  );
}

/** The theme the manager chose: ahead of `useTheme().theme` while it fades. */
export function useSelectedTheme() {
  return useContext(ChoiceContext);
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
  const selected = useContext(ChoiceContext);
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
            backgroundColor: themeColors[selected].background,
          }}
        />
      ) : null}
    </View>
  );
}
