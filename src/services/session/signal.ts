/**
 * A session event any area can announce or follow without importing the auth
 * feature (R2): who listens subscribes, and gets back the function that
 * unsubscribes.
 */
export function createSignal<Result = void>() {
  const listeners = new Set<() => Result>();
  return {
    /** Calls every listener, in subscription order. */
    emit(): void {
      listeners.forEach((listener) => listener());
    },
    /** A snapshot of the listeners, for callers that wait on them. */
    listeners(): (() => Result)[] {
      return [...listeners];
    },
    subscribe(listener: () => Result): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
