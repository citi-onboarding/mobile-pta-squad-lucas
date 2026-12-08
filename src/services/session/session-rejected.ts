type Listener = () => void;

const listeners = new Set<Listener>();

/**
 * Tells the session owner that the server rejected the credential (`401`) on a
 * data query. Lets any feature report it without importing the auth feature
 * (R2); the auth feature decides what ending the session means.
 */
export function reportSessionRejected(): void {
  listeners.forEach((listener) => listener());
}

/** Subscribes to rejections; returns the function that unsubscribes. */
export function onSessionRejected(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
