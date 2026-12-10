import { type ReactNode, useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { haptics } from "@/services/haptics";
import { duration, easing, prefersReducedMotion, timed } from "@/shared/motion";
import { colors } from "@/styles/tokens";

import { useSelectedTheme, useTheme, useThemeColors } from "./theme";

const native = Platform.OS !== "web";
const bulb = colors.bulb;

// The web portal's glass bulb (theme-toggle.css), drawn in SVG. Canvas in the
// web's pixels: the bulb box is 37 × 34, with room for the halo around it.
const VIEW_BOX = "-2 -4 41 38";
const WIDTH = 30;
const HEIGHT = (WIDTH * 38) / 41;

// The glass: the web's border-radius 54% 54% 40% 40% / 48% 48% 56% 56% on a
// 23 × 25 box at (7, 2), with the radii scaled as CSS does when they overflow.
const GLASS =
  "M18.5 2 A11.5 11.11 0 0 1 30 13.11 V14.04 A8.52 12.96 0 0 1 21.48 27 " +
  "H15.52 A8.52 12.96 0 0 1 7 14.04 V13.11 A11.5 11.11 0 0 1 18.5 2 Z";
const FILAMENT =
  "M14.5 24 V16.5 A3 3 0 0 1 17.5 13.5 H19.5 A3 3 0 0 1 22.5 16.5 V24";
const BASE =
  "M14 23 H23 A2 2 0 0 1 25 25 V26 A5 5 0 0 1 20 31 H17 A5 5 0 0 1 12 26 V25 A2 2 0 0 1 14 23 Z";
const BASE_LINES = "M12.5 25 H24.5 M12.5 27 H24.5 M13 29 H24";

const layer = {
  position: "absolute" as const,
  top: 0,
  left: 0,
  width: WIDTH,
  height: HEIGHT,
};

function Layer({ children }: { children: ReactNode }) {
  return (
    <Svg width={WIDTH} height={HEIGHT} viewBox={VIEW_BOX}>
      {children}
    </Svg>
  );
}

/**
 * The web's glass bulb: lit in day tones on a light ground, out in night
 * tones on a navy one. When it goes out, halo, glow and day tones fade first
 * and the filament last.
 */
export function ThemeBulb({ lit }: { lit: boolean }) {
  const [light] = useState(() => new Animated.Value(lit ? 1 : 0));
  const [filament] = useState(() => new Animated.Value(lit ? 1 : 0));

  useEffect(() => {
    // Less motion: the bulb is simply lit or out.
    if (prefersReducedMotion()) {
      light.setValue(lit ? 1 : 0);
      filament.setValue(lit ? 1 : 0);
      return;
    }
    const motion = Animated.parallel([
      Animated.timing(light, {
        toValue: lit ? 1 : 0,
        duration: 200,
        easing: Easing.out(Easing.ease),
        useNativeDriver: native,
      }),
      Animated.timing(filament, {
        toValue: lit ? 1 : 0,
        duration: lit ? 140 : 310,
        easing: lit
          ? Easing.out(Easing.ease)
          : Easing.bezier(0.16, 0.5, 0.48, 1),
        useNativeDriver: native,
      }),
    ]);
    motion.start();
    return () => motion.stop();
  }, [lit, light, filament]);

  // The night layers show as the light goes: day tones when lit, so the
  // light theme gets a bulb drawn for it, not the night one lit up.
  const dark = light.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });

  return (
    <View style={{ width: WIDTH, height: HEIGHT }}>
      {/* Halo around the bulb. */}
      <Animated.View style={[layer, { opacity: light }]}>
        <Layer>
          <Defs>
            <RadialGradient id="bulb-halo" cx="0.5" cy="0.5" r="0.707">
              <Stop offset="0.04" stopColor={bulb.haloCore} stopOpacity={0.5} />
              <Stop
                offset="0.41"
                stopColor={bulb.haloEdge}
                stopOpacity={0.18}
              />
              <Stop offset="0.7" stopColor={bulb.haloEdge} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={-1} y={-3} width={39} height={34} fill="url(#bulb-halo)" />
        </Layer>
      </Animated.View>

      {/* The day glass: pale and warm, so the lit bulb never looks dim on a
          light ground. */}
      <View style={layer}>
        <Layer>
          <Defs>
            <LinearGradient
              id="bulb-day-glass"
              x1="0.21"
              y1="0.09"
              x2="0.79"
              y2="0.91"
            >
              <Stop offset="0" stopColor={bulb.dayGlassTop} />
              <Stop offset="0.72" stopColor={bulb.dayGlassBottom} />
            </LinearGradient>
          </Defs>
          <Path d={GLASS} fill="url(#bulb-day-glass)" />
        </Layer>
      </View>

      {/* The night glass, unlit, over the day one: it fades as the bulb
          lights. */}
      <Animated.View style={[layer, { opacity: dark }]}>
        <Layer>
          <Defs>
            <LinearGradient
              id="bulb-glass"
              x1="0.21"
              y1="0.09"
              x2="0.79"
              y2="0.91"
            >
              <Stop offset="0" stopColor={bulb.glassTop} />
              <Stop offset="0.72" stopColor={bulb.glassBottom} />
            </LinearGradient>
            <RadialGradient id="bulb-highlight" cx="0.29" cy="0.24" r="1.04">
              <Stop offset="0" stopColor={bulb.highlight} stopOpacity={0.49} />
              <Stop offset="0.34" stopColor={bulb.highlight} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Path d={GLASS} fill="url(#bulb-glass)" />
          <Path d={GLASS} fill="url(#bulb-highlight)" />
        </Layer>
      </Animated.View>

      {/* Warm light inside the glass. */}
      <Animated.View style={[layer, { opacity: light }]}>
        <Layer>
          <Defs>
            <RadialGradient id="bulb-warmth" cx="0.53" cy="0.61" r="0.81">
              <Stop offset="0" stopColor={bulb.warmthCore} stopOpacity={0.98} />
              <Stop
                offset="0.55"
                stopColor={bulb.warmthCore}
                stopOpacity={0.85}
              />
              <Stop offset="1" stopColor={bulb.warmthEdge} stopOpacity={0.7} />
            </RadialGradient>
          </Defs>
          <Path d={GLASS} fill="url(#bulb-warmth)" />
        </Layer>
      </Animated.View>

      {/* Gloss, outline, filament and screw base in day tones. */}
      <View style={layer}>
        <Layer>
          <Defs>
            <RadialGradient
              id="bulb-day-highlight"
              cx="0.29"
              cy="0.24"
              r="1.04"
            >
              <Stop
                offset="0"
                stopColor={bulb.dayHighlight}
                stopOpacity={0.75}
              />
              <Stop
                offset="0.3"
                stopColor={bulb.dayHighlight}
                stopOpacity={0}
              />
            </RadialGradient>
          </Defs>
          <Path d={GLASS} fill="url(#bulb-day-highlight)" />
          <Path d={GLASS} fill="none" stroke={bulb.dayStroke} strokeWidth={1} />
          <Path
            d={FILAMENT}
            fill="none"
            stroke={bulb.dayFilament}
            strokeWidth={1}
          />
          <Path d={BASE} fill={bulb.dayBaseDark} />
          <Path d={BASE_LINES} stroke={bulb.dayBaseLight} strokeWidth={0.9} />
        </Layer>
      </View>

      {/* The same in night tones, over the day ones while the bulb is out. */}
      <Animated.View style={[layer, { opacity: dark }]}>
        <Layer>
          <Path
            d={GLASS}
            fill="none"
            stroke={bulb.glassStroke}
            strokeWidth={1}
          />
          <Path
            d={FILAMENT}
            fill="none"
            stroke={bulb.filament}
            strokeWidth={1}
          />
          <Path d={BASE} fill={bulb.baseDark} />
          <Path d={BASE_LINES} stroke={bulb.baseLight} strokeWidth={0.9} />
        </Layer>
      </Animated.View>

      {/* The glowing filament, the last to go out. */}
      <Animated.View style={[layer, { opacity: filament }]}>
        <Layer>
          <Rect
            x={13.5}
            y={11.5}
            width={10}
            height={5}
            rx={2.5}
            fill={bulb.filamentGlow}
            opacity={0.55}
          />
          <Rect
            x={15}
            y={13}
            width={7}
            height={2}
            rx={1}
            fill={bulb.filamentLit}
          />
        </Layer>
      </Animated.View>
    </View>
  );
}

/** "Modo escuro": the web's bulb on a navy tile and a switch. */
export function DarkModeRow() {
  const { toggle } = useTheme();
  const selected = useSelectedTheme();
  // The switch follows the choice at once; the screen follows behind the veil.
  const dark = selected === "dark";
  const themedColors = useThemeColors();
  const [knob] = useState(() => new Animated.Value(dark ? 1 : 0));

  useEffect(() => {
    const motion = Animated.timing(knob, {
      toValue: dark ? 1 : 0,
      duration: timed(duration.select),
      easing: easing.standard,
      useNativeDriver: false,
    });
    motion.start();
    return () => motion.stop();
  }, [dark, knob]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Modo escuro"
      accessibilityState={{ checked: dark }}
      aria-checked={dark}
      onPress={() => {
        haptics.select();
        toggle();
      }}
      className="flex-row items-center gap-3 px-4 py-3 active:bg-sunken"
    >
      {/* Navy ground when dark, a warm light one when light. */}
      <View
        className={`h-8 w-8 items-center justify-center overflow-hidden rounded-md ${dark ? "bg-navy" : "bg-amber-soft"}`}
      >
        <View style={{ transform: [{ scale: 0.86 }] }}>
          <ThemeBulb lit={!dark} />
        </View>
      </View>
      <Text className="flex-1 font-medium text-body text-ink">Modo escuro</Text>
      <Animated.View
        style={{
          width: 38,
          height: 22,
          borderRadius: 11,
          padding: 2,
          backgroundColor: knob.interpolate({
            inputRange: [0, 1],
            outputRange: [
              dark ? themedColors.ink.muted : colors.navy.muted,
              colors.amber.DEFAULT,
            ],
          }),
        }}
      >
        <Animated.View
          style={{
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: colors.surface,
            transform: [
              {
                translateX: knob.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 16],
                }),
              },
            ],
          }}
        />
      </Animated.View>
    </Pressable>
  );
}
