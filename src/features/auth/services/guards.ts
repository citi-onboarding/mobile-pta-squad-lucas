import { isSessionUser, type SessionUser } from "@/services/session";

export type SignInResponse = {
  user: SessionUser;
  accessToken: string;
  tokenType: "Bearer";
};

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function isSignInResponse(value: unknown): value is SignInResponse {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    isSessionUser(r.user) &&
    typeof r.accessToken === "string" &&
    TOKEN.test(r.accessToken) &&
    r.tokenType === "Bearer"
  );
}
