import AsyncStorage from "@react-native-async-storage/async-storage";

import type { CachedEntry } from "./types";

const PREFIX = "offline-data:";

// Bumped on every removal, so that older queries can tell they are outdated.
let generation = 0;

type StoredEntry = { data: unknown; fetchedAt: string };

function isStoredEntry(value: unknown): value is StoredEntry {
  if (typeof value !== "object" || value === null) return false;
  const { data, fetchedAt } = value as Record<string, unknown>;
  return (
    data !== undefined &&
    typeof fetchedAt === "string" &&
    !Number.isNaN(new Date(fetchedAt).getTime())
  );
}

export const cacheStorage = {
  generation: () => generation,

  /** Reads a copy; a missing, unparsable or malformed value reads as `null`. */
  async read<T>(key: string): Promise<CachedEntry<T> | null> {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isStoredEntry(parsed)) return null;
      return { data: parsed.data as T, fetchedAt: new Date(parsed.fetchedAt) };
    } catch {
      return null;
    }
  },

  async write<T>(key: string, entry: CachedEntry<T>): Promise<void> {
    const stored: StoredEntry = {
      data: entry.data,
      fetchedAt: entry.fetchedAt.toISOString(),
    };
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(stored));
  },

  /** Removes every cached copy; keys outside the prefix are left alone. */
  async clearAll(): Promise<void> {
    generation += 1;
    const keys = await AsyncStorage.getAllKeys();
    const cached = keys.filter((key) => key.startsWith(PREFIX));
    if (cached.length > 0) await AsyncStorage.multiRemove(cached);
  },
};
