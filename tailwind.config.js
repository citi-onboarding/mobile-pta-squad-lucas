const tokens = require("./src/styles/tokens.json");

// The tokens a theme can change (tokens.themes) become CSS variables, set per
// subtree with NativeWind's vars() (src/styles/tokens.ts). Everything else
// stays a plain value.
const themed = tokens.themes.dark;

function withVariables(colors, overrides, path = []) {
  const out = {};
  for (const [key, value] of Object.entries(colors)) {
    const override = overrides?.[key];
    if (typeof value === "object") {
      out[key] = withVariables(value, override, [...path, key]);
    } else if (override !== undefined) {
      const name = [...path, key].filter((p) => p !== "DEFAULT").join("-");
      out[key] = `rgb(var(--c-${name}) / <alpha-value>)`;
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: withVariables(tokens.colors, themed),
      fontFamily: tokens.fontFamily,
      fontSize: tokens.fontSize,
      spacing: tokens.spacing,
      borderRadius: tokens.radius,
    },
  },
  plugins: [],
};
