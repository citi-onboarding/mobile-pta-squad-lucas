/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",

  // The first test of a suite transforms the whole screen tree on a cold
  // cache (CI starts with none): about 15s locally since the sign-in scene,
  // more on a CI runner. Only that first test is slow; the rest take < 1s.
  testTimeout: 60_000,

  // gesture-handler installs native bindings on mount; without this setup any
  // test that renders GestureHandlerRootView breaks.
  setupFiles: [
    "<rootDir>/test/env.ts",
    "<rootDir>/node_modules/react-native-gesture-handler/jestSetup.js",
  ],

  setupFilesAfterEnv: ["<rootDir>/test/setup.ts"],

  // three ships ES modules (also examples/jsm) that jest-expo's default list
  // does not transform. Under pnpm the package lives in node_modules/.pnpm/,
  // which the `.pnpm` alternative already lets through.
  transformIgnorePatterns: [
    "/node_modules/(?!(.pnpm|react-native|@react-native|@react-native-community|expo|@expo|@expo-google-fonts|react-navigation|@react-navigation|@sentry/react-native|native-base|standard-navigation|three))",
    "/node_modules/react-native-reanimated/plugin/",
    "/node_modules/@react-native/babel-preset/",
  ],

  // three is about 2 MB of ES modules and needs nothing but ESM to CommonJS.
  // Through jest-expo's full preset its transform took over 15s on a cold
  // cache, inside the first test of a suite, which timed out on CI.
  // Listed before the preset's own entry, so it wins for these files.
  transform: {
    "/node_modules/three/.+\\.js$": [
      "babel-jest",
      {
        babelrc: false,
        configFile: false,
        plugins: ["@babel/plugin-transform-modules-commonjs"],
      },
    ],
  },

  // These aliases must agree with tsconfig.json. Order matters:
  // "@/assets/*" is more specific and has to be evaluated before "@/*".
  moduleNameMapper: {
    "^@/assets/(.*)$": "<rootDir>/assets/$1",
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@test/(.*)$": "<rootDir>/test/$1",
  },

  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!src/**/*.d.ts",
    "!src/app/**",
    "!src/styles/**",
    "!**/__tests__/**",
    "!**/index.ts",
    // Type-only files emit no code: 0% on them is noise, not risk.
    "!src/**/types.ts",
  ],

  // A floor, not a target. The policy for raising it lives in
  // docs/conventions/testing.md.
  coverageThreshold: {
    global: {
      statements: 70,
      branches: 60,
      functions: 70,
      lines: 70,
    },
  },
};
