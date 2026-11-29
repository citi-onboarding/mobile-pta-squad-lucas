import { HttpError } from "@/services/http";

import { messages } from "../messages";

/** Maps a failed sign-in to the reason shown to the user. */
export function signInFailureMessage(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.isNetworkError) return messages.network;
    if (error.status === 401) return messages.invalidCredentials;
    if (error.status === 400) return messages.invalidRequest;
    if (error.status === 429) return messages.tooManyRequests;
  }
  return messages.server;
}
