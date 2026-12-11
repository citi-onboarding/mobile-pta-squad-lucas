import { createSignal } from "./signal";

/** `open` only while the session is confirmed; `closed` otherwise. */
export type SessionGate = "open" | "closed";

const changed = createSignal();

// Open until a session owner says otherwise: with none mounted there is
// nothing to ask, and the frame on its own (tests) shows its screens.
let gate: SessionGate = "open";

/**
 * Tells every screen whether the session is confirmed. Closed while it is
 * being checked, locked behind the fingerprint, or nobody is signed in: no
 * tab shows content then. Lets the frame obey the session without importing
 * the auth feature (R2).
 */
export function setSessionGate(next: SessionGate): void {
  if (gate === next) return;
  gate = next;
  changed.emit();
}

/** Where the gate is now. */
export function getSessionGate(): SessionGate {
  return gate;
}

/** Subscribes to the gate; returns the function that unsubscribes. */
export const onSessionGateChange = changed.subscribe;
