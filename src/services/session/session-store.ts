import * as SecureStore from "expo-secure-store";

import { isSessionUser } from "./guards";
import type { SessionStore, StoredSession } from "./types";

const STORAGE_KEY = "distrilux.session";

function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== "object" || value === null) return false;
  const { credential, user } = value as Record<string, unknown>;
  return (
    typeof credential === "string" && credential !== "" && isSessionUser(user)
  );
}

export const sessionStore: SessionStore = {
  async load() {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isStoredSession(parsed)) return parsed;
    } catch {
      // Falls through: an unreadable value is the same as no session.
    }
    await SecureStore.deleteItemAsync(STORAGE_KEY);
    return null;
  },

  async save(session) {
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session));
  },

  async clear() {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  },
};
