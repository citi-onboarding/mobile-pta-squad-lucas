import { vars } from "nativewind";
import { createContext, type ReactNode, useContext } from "react";
import { View } from "react-native";

import {
  type Colors,
  type Elevation,
  shadows,
  type Theme,
  themeColors,
  themeVariables,
} from "@/styles/tokens";

type ThemeValue = { theme: Theme };

// The theme is fixed at light for now; a switch arrives with `app-dark-theme`.
const ThemeContext = createContext<ThemeValue>({ theme: "light" });

// The variables of each theme, built once.
const scopes: Record<Theme, ReturnType<typeof vars>> = {
  light: vars(themeVariables.light),
  dark: vars(themeVariables.dark),
};

/** Holds the theme of the signed-in screens (light). */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeContext.Provider value={{ theme: "light" }}>
      {children}
    </ThemeContext.Provider>
  );
}

/** The theme in use. */
export function useTheme() {
  return useContext(ThemeContext);
}

/** Raw colors of the theme, for props that take no className. */
export function useThemeColors(): Colors {
  return themeColors[useContext(ThemeContext).theme];
}

/** The shadow of an elevation in the theme, as a style. */
export function useElevation(level: Elevation): { boxShadow: string } {
  return { boxShadow: shadows[useContext(ThemeContext).theme][level] };
}

/**
 * Applies a theme's colors to everything inside it: the classes of the
 * themed tokens (`bg-surface`, `text-ink`…) read these variables. A portal
 * such as a Modal needs its own scope, since on web the variables do not
 * cross it.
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
