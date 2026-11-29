/**
 * Defines the public environment variables before any module is imported, so
 * `src/config/env.ts` never depends on a local `.env` file.
 */
process.env.EXPO_PUBLIC_API_URL = "http://api.test";
