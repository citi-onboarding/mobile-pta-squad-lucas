import { HttpError } from "@/services/http";
import { cacheStorage } from "@/services/storage";

export type CachedResult<T> = { data: T; fetchedAt: Date; fresh: boolean };

/**
 * Runs a read request and keeps its last successful response per `key`.
 *
 * - Success: stores `{ data, fetchedAt }` and returns it as fresh. A failure to
 *   store never hides the data.
 * - Connectivity failure or timeout (`HttpError.isNetworkError`): returns the
 *   stored copy as not fresh, with its original time. No readable copy means
 *   the original error is rethrown.
 * - Any other error is rethrown and the stored copy is left untouched.
 */
export async function fetchWithCache<T>(
  key: string,
  request: () => Promise<T>,
): Promise<CachedResult<T>> {
  const generation = cacheStorage.generation();
  try {
    const data = await request();
    const fetchedAt = new Date();
    // Data requested before the cache was removed belongs to an ended session.
    if (generation === cacheStorage.generation()) {
      await cacheStorage.write(key, { data, fetchedAt }).catch(() => undefined);
    }
    return { data, fetchedAt, fresh: true };
  } catch (error) {
    if (!(error instanceof HttpError) || !error.isNetworkError) throw error;
    const copy = await cacheStorage.read<T>(key).catch(() => null);
    if (!copy) throw error;
    return { data: copy.data, fetchedAt: copy.fetchedAt, fresh: false };
  }
}
