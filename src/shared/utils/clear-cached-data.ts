import { cacheStorage } from "@/services/storage";

/** Removes every cached query copy. Call it whenever the local session ends. */
export async function clearCachedData(): Promise<void> {
  await cacheStorage.clearAll();
}
