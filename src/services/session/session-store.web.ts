import type { SessionStore, StoredSession } from "./types";

// Memory only on web: nothing survives a reload (spec: Credential storage).
let current: StoredSession | null = null;

export const sessionStore: SessionStore = {
  load: async () => current,
  save: async (session) => {
    current = session;
  },
  clear: async () => {
    current = null;
  },
};
