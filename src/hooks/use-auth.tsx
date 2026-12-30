import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { AccountExistsError } from "@/lib/auth-errors";
import type { RegisterInput } from "@/lib/auth-schemas";

export type AuthUser = User;

type AuthContextValue = {
  user: AuthUser | null;
  /** True until the first check of the saved session has finished. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  /** Resolves to "confirm-email" when the person must open the emailed link before signing in. */
  register: (input: RegisterInput) => Promise<"signed-in" | "confirm-email">;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // The single auth listener of the app.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      // Deferred: accounts calls made inside this callback would wait on it forever.
      setTimeout(() => {
        void router.invalidate();
        if (event !== "SIGNED_OUT") void queryClient.invalidateQueries();
      }, 0);
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    // What the person told us at sign-up. It is a request, not a permission:
    // access rights come from the roles table, never from these details.
    const details: Record<string, string> = {
      full_name: input.fullName,
      account_type: input.accountType,
    };
    if (input.accountType === "student" && input.grade !== undefined) {
      details["grade"] = String(input.grade);
    }
    if (input.accountType === "teacher" && input.school) details["school"] = input.school;

    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { emailRedirectTo: `${window.location.origin}/dashboard`, data: details },
    });
    if (error) throw error;
    // An existing email comes back as a user with no identities instead of an error.
    if (data.user && data.user.identities?.length === 0) throw new AccountExistsError();
    return data.session ? "signed-in" : "confirm-email";
  }, []);

  const signOut = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, loading, signIn, register, signOut }),
    [user, loading, signIn, register, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
