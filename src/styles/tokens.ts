/**
 * Design tokens — the single source of truth (rule R6).
 *
 * The values live in `tokens.json` because two worlds consume them:
 * `tailwind.config.js` (CommonJS, build time) and the application code
 * (TypeScript). JSON avoids duplicating the values in two formats.
 *
 * Prefer the utility classes (`bg-brand`, `text-ink-muted`). Import from here
 * only when you need the raw value — animations, native APIs such as
 * `SystemUI.setBackgroundColorAsync`, or props that do not accept className.
 * Inside the signed-in screens, read raw values through `useThemeColors()`
 * (`@/shared/components`), so they follow the dark theme.
 */
import tokens from "./tokens.json";

export const { colors, fontFamily, radius } = tokens;

type Space = keyof typeof tokens.spacing;

/** The spacing tokens in points, for styles that take no className. */
export const space = Object.fromEntries(
  Object.entries(tokens.spacing).map(([key, value]) => [
    key,
    parseInt(value, 10),
  ]),
) as Record<Space, number>;

export type Colors = typeof colors;
export type FontFamily = typeof fontFamily;
export type Theme = "light" | "dark";
export type Elevation = keyof typeof tokens.shadow.light;

/**
 * Layered shadows for each theme, as `boxShadow` values. The light theme
 * separates surfaces with soft shadows; the dark one with tone, so its
 * shadows only ground the raised layers.
 */
export const shadows: Record<Theme, Record<Elevation, string>> = tokens.shadow;

type Overrides = { [key: string]: string | Overrides };

const darkOverrides: Overrides = tokens.themes.dark;

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

/**
 * The CSS variables of a theme, for NativeWind's vars(): one per token that
 * the dark theme changes, named as in tailwind.config.js (`--c-line-soft`),
 * holding the RGB channels.
 */
function variablesOf(
  base: Overrides,
  overrides: Overrides,
  path: string[] = [],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, override] of Object.entries(overrides)) {
    const value = base[key];
    if (typeof override === "object" && typeof value === "object") {
      Object.assign(out, variablesOf(value, override, [...path, key]));
    } else if (typeof value === "string" && typeof override === "string") {
      const name = [...path, key].filter((p) => p !== "DEFAULT").join("-");
      out[`--c-${name}`] = channels(value);
    }
  }
  return out;
}

function merge(base: Overrides, overrides: Overrides): Overrides {
  const out: Overrides = { ...base };
  for (const [key, override] of Object.entries(overrides)) {
    const value = base[key];
    out[key] =
      typeof override === "object" && typeof value === "object"
        ? merge(value, override)
        : override;
  }
  return out;
}

const darkColors = merge(colors as unknown as Overrides, darkOverrides);

/** Values of the themed tokens, as CSS variables, for each theme. */
export const themeVariables: Record<Theme, Record<string, string>> = {
  light: variablesOf(colors as unknown as Overrides, darkOverrides),
  dark: variablesOf(darkColors, darkOverrides),
};

/** The raw colors of a theme. */
export const themeColors: Record<Theme, Colors> = {
  light: colors,
  dark: darkColors as unknown as Colors,
};

export default tokens;
