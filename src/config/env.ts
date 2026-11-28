/**
 * Typed, centralized environment configuration.
 *
 * Variables prefixed with `EXPO_PUBLIC_` are inlined at build time and readable
 * inside the bundle: they are public by definition. Never put a secret here —
 * API keys, tokens and credentials belong on the backend.
 *
 * Declare the values in `.env` (not versioned) or in the EAS Build variables.
 */

export type Environment = "development" | "staging" | "production";

export type Env = {
  apiBaseUrl: string;
  environment: Environment;
  isProduction: boolean;
};

/** Use this for a variable the app cannot work without. */
export function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. Define it in .env or in the EAS Build variables.`,
    );
  }
  return value;
}

const environment = (process.env.EXPO_PUBLIC_ENV ??
  "development") as Environment;

export const env: Env = {
  apiBaseUrl: required("EXPO_PUBLIC_API_URL", process.env.EXPO_PUBLIC_API_URL),
  environment,
  isProduction: environment === "production",
};
