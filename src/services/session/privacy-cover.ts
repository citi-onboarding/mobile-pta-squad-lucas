import { createSignal } from "./signal";

const changed = createSignal();

let up = false;

/**
 * Raised by the session owner when the app leaves the foreground with the
 * fingerprint unlock on, so that the system's app switcher snapshot and the
 * first frames after returning show no content. The frame obeys it without
 * importing the auth feature (R2).
 */
export function setPrivacyCover(next: boolean): void {
  if (up === next) return;
  up = next;
  changed.emit();
}

/** Whether the cover is up now. */
export function isPrivacyCoverUp(): boolean {
  return up;
}

/** Subscribes to the cover; returns the function that unsubscribes. */
export const onPrivacyCoverChange = changed.subscribe;
