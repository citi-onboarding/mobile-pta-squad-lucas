import { createSignal } from "./signal";

const rejected = createSignal();

/**
 * Tells the session owner that the server rejected the credential (`401`) on a
 * data query. Lets any feature report it without importing the auth feature
 * (R2); the auth feature decides what ending the session means.
 */
export function reportSessionRejected(): void {
  rejected.emit();
}

/** Subscribes to rejections; returns the function that unsubscribes. */
export const onSessionRejected = rejected.subscribe;
