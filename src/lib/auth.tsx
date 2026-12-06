// Sesión del usuario: un solo oyente de cambios de sesión para toda la aplicación.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AuthUser = { id: string; name: string; email: string };
type AuthState = { ready: boolean; user: AuthUser | null; signOut: () => Promise<void> };

const toUser = (u: User | null | undefined): AuthUser | null => {
  if (!u) return null;
  const meta = u.user_metadata as Record<string, unknown>;
  const named = [meta["full_name"], meta["name"]].find((v): v is string => typeof v === "string" && v.trim().length > 0);
  const email = u.email ?? "";
  return { id: u.id, email, name: named ?? email.split("@")[0] ?? "Participante" };
};

const AuthContext = createContext<AuthState>({ ready: false, user: null, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [state, setState] = useState<{ ready: boolean; user: AuthUser | null }>({ ready: false, user: null });

  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession().then(({ data }) => { if (alive) setState({ ready: true, user: toUser(data.session?.user) }); });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setState({ ready: true, user: toUser(session?.user) });
      void router.invalidate();
      if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
    });
    return () => { alive = false; data.subscription.unsubscribe(); };
  }, [router, queryClient]);

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
  };

  return <AuthContext.Provider value={{ ...state, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
