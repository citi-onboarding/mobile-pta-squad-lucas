export const SESSION_USER_ROLES = [
  "MANAGER",
  "SELLER",
  "FINANCE",
  "ADMIN",
] as const;

export type SessionUserRole = (typeof SESSION_USER_ROLES)[number];

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: SessionUserRole;
  erpSellerName: string | null;
};

export type StoredSession = {
  credential: string;
  user: SessionUser;
};

export type SessionStore = {
  load: () => Promise<StoredSession | null>;
  save: (session: StoredSession) => Promise<void>;
  clear: () => Promise<void>;
};
