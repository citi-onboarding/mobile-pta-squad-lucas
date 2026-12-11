import { useEffect, useState } from "react";

import { sessionStore, type SessionUser } from "@/services/session";

const roleLabel: Record<SessionUser["role"], string> = {
  MANAGER: "Gerente",
  SELLER: "Vendedor",
  FINANCE: "Financeiro",
  ADMIN: "Administrador",
};

/** The signed-in user's name, first name, initials and role label. */
export function useSessionUser() {
  const [user, setUser] = useState<SessionUser | null>(null);
  useEffect(() => {
    let live = true;
    void sessionStore.load().then(
      (stored) => {
        if (live) setUser(stored?.user ?? null);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);
  const name = user?.name.trim() ?? "";
  const words = name.split(/\s+/).filter(Boolean);
  const initials = words
    .filter((_, i) => i === 0 || i === words.length - 1)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return {
    name,
    firstName: words[0] ?? "",
    initials,
    role: user ? roleLabel[user.role] : "",
  };
}
