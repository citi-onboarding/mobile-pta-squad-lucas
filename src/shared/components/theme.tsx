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
import { View } from "react-native";

import { themePreference } from "@/services/storage";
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
};

const ThemeContext = createContext<ThemeValue>({
  theme: "light",
  toggle: () => undefined,
});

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
  }, []);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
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
  children,
}: {
  theme?: Theme;
  className?: string;
  children: ReactNode;
}) {
  const chosen = useContext(ThemeContext).theme;
  return (
    <View className={className} style={scopes[theme ?? chosen]}>
      {children}
    </View>
  );
}
