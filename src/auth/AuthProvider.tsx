import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  /** True until the initial getSession() resolves — guards must wait for this. */
  loading: boolean;
  signInWithPassword: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Owns Supabase auth state. Seeds from getSession() and keeps in sync via
 * onAuthStateChange (covering token refresh, sign-out in another tab, etc.).
 * The backend provisions the user JIT on first authed call — there is no signup.
 *
 * Also drops the React Query cache whenever the signed-in user changes (sign-out,
 * or a different account signing in): ['me'], ['chats'] and ['chat', id] hold one
 * person's chat history and CV-derived profile, and must never be shown to the
 * next person using the same browser.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  // `undefined` = no auth event seen yet, so there is nothing cached to protect.
  const prevUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      // Keyed on the user id, not the event: TOKEN_REFRESHED and the initial
      // session seed for the same user keep the cache; only a real change of
      // identity (to another user or to signed-out) clears it.
      const nextUserId = nextSession?.user.id ?? null;
      if (prevUserId.current !== undefined && prevUserId.current !== nextUserId) {
        queryClient.clear();
      }
      prevUserId.current = nextUserId;
      setSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      async signInWithPassword(email: string, password: string) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      async signOut() {
        await supabase.auth.signOut();
      },
    }),
    [session, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
