import Svg, { Path } from "react-native-svg";

import { colors } from "@/styles/tokens";

// The DistriLux mark, traced on the same 311 by 40 grid as the web portal's
// wordmark: the faceted D with an amber chevron, "ISTRI" and an amber "LUX".
const D = "M14 0H32.5L47 14V26L33 40H14V31H0V25H14V15H0V9H14Z";
const CHEVRON = "M20 12H25L30.5 20L25 28H20L25.5 20Z";
const ISTRI = [
  "M54 0H62V40H54Z",
  "M76 0H95L101 6V12H93V7.5L91.5 6H78.5L77 7.5V14.5L78.5 16H95L101 22V34L95 40H76L70 34V29H77V32.5L78.5 34H91.5L93 32.5V24.5L91.5 23H76L70 17V6Z",
  "M106 0H138V6H126V40H118V6H106Z",
  "M144 0H170L176 6V19L172 22.5L176 26.5V40H168V28L165 25H152V40H144ZM152 6V18.5H166L168 16.5V7.5L166.5 6Z",
  "M185 0H193V40H185Z",
].join("");
const LUX = [
  "M202 0H210V34H230V40H202Z",
  "M235 0H243V32L245.5 34H257.5L260 32V0H268V34L262 40H241L235 34Z",
  "M274 0H283L292 13L301 0H310L296.5 19.5L310.5 40H301.5L292 26.5L282.5 40H273.8L287.5 19.5Z",
].join("");

type Tone = "onNavy" | "onLight";

/** The D symbol alone, for the header. */
export function BrandSymbol({
  size = 32,
  tone = "onNavy",
}: {
  size?: number;
  tone?: Tone;
}) {
  return (
    <Svg
      accessibilityLabel="DistriLux"
      width={size * (47 / 40)}
      height={size}
      viewBox="0 0 47 40"
    >
      <Path
        d={D}
        fill={tone === "onNavy" ? colors.ink.inverse : colors.navy.DEFAULT}
      />
      <Path d={CHEVRON} fill={colors.amber.DEFAULT} />
    </Svg>
  );
}

/** The full wordmark, for the sign-in screen. */
export function BrandWordmark({
  width = 220,
  tone = "onNavy",
}: {
  width?: number;
  tone?: Tone;
}) {
  return (
    <Svg
      accessibilityLabel="DistriLux"
      width={width}
      height={width * (40 / 311)}
      viewBox="0 0 311 40"
    >
      <Path
        d={D + ISTRI}
        fill={tone === "onNavy" ? colors.ink.inverse : colors.navy.DEFAULT}
      />
      <Path d={CHEVRON + LUX} fill={colors.amber.DEFAULT} />
    </Svg>
  );
}
