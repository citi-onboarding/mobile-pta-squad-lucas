import { createSignal } from "./signal";

const signedIn = createSignal();

/**
 * Tells the screens a session has started (sign-in or restore), so that a tab
 * mounted before it can read its data without waiting to be visited.
 */
export function announceSignedIn(): void {
  signedIn.emit();
}

/** Subscribes to the start of a session; returns the function that unsubscribes. */
export const onSignedIn = signedIn.subscribe;
