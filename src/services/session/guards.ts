import { SESSION_USER_ROLES, type SessionUser } from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value !== "";
}

export function isSessionUser(value: unknown): value is SessionUser {
  if (typeof value !== "object" || value === null) return false;
  const u = value as Record<string, unknown>;
  return (
    typeof u.id === "string" &&
    UUID.test(u.id) &&
    isNonEmptyString(u.name) &&
    isNonEmptyString(u.email) &&
    typeof u.role === "string" &&
    (SESSION_USER_ROLES as readonly string[]).includes(u.role) &&
    (typeof u.erpSellerName === "string" || u.erpSellerName === null)
  );
}
