import { httpClient } from "@/services/http";

import { isSessionUser, type SessionUser } from "@/services/session";

import { isSignInResponse, type SignInResponse } from "./guards";

/** The backend answered with success but not with the agreed shape. */
export class ContractError extends Error {
  constructor() {
    super("The sign-in response does not match the agreed contract.");
    this.name = "ContractError";
  }
}

export const authService = {
  async login(email: string, password: string): Promise<SignInResponse> {
    const response = await httpClient.post<unknown>("/api/v1/auth/login", {
      email,
      password,
      client: "mobile",
    });
    if (!isSignInResponse(response)) throw new ContractError();
    return response;
  },

  async me(credential: string): Promise<SessionUser> {
    const response = await httpClient.get<unknown>("/api/v1/auth/me", {
      credential,
    });
    if (!isSessionUser(response)) throw new ContractError();
    return response;
  },

  async logout(credential: string): Promise<void> {
    await httpClient.post("/api/v1/auth/logout", undefined, { credential });
  },
};
