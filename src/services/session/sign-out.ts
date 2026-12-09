import { createSignal } from "./signal";

const requested = createSignal<void | Promise<void>>();
const signedOut = createSignal();

/**
 * Asks the session owner to end the session. Resolves when every listener has
 * finished, whether it succeeded or failed: lets any area start a sign-out
 * without importing the auth feature (R2).
 */
export async function requestSignOut(): Promise<void> {
  await Promise.allSettled(
    // `async` wrappers turn a synchronous throw into a rejection.
    requested.listeners().map(async (listener) => listener()),
  );
}

/** Subscribes the session owner to sign-out requests. */
export const onSignOutRequested = requested.subscribe;

/**
 * Tells the screens the session has ended, so that caches and per-tab state
 * of the previous session are forgotten.
 */
export function announceSignedOut(): void {
  signedOut.emit();
}

/** Subscribes to the end of a session; returns the function that unsubscribes. */
export const onSignedOut = signedOut.subscribe;
