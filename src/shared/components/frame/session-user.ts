import { useEffect, useState } from "react";

import { sessionStore, type SessionUser } from "@/services/session";

/** The signed-in user's name and first name, read from the stored session. */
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
  return { name, firstName: name.split(/\s+/)[0] ?? "" };
}
