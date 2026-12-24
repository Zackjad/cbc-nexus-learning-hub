import { ID, type Models } from "appwrite";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { getAccount } from "@/lib/appwrite";
import type { RegisterInput } from "@/lib/auth-schemas";

export type AuthUser = Models.User<Models.DefaultPreferences>;

type AuthContextValue = {
  user: AuthUser | null;
  /** True until the first check of the saved session has finished. */
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getAccount()
      .get()
      .then((u) => !cancelled && setUser(u))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const account = getAccount();
    await account.createEmailPasswordSession({ email, password });
    setUser(await account.get());
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const account = getAccount();
    await account.create({
      userId: ID.unique(),
      email: input.email,
      password: input.password,
      name: input.fullName,
    });
    await account.createEmailPasswordSession({ email: input.email, password: input.password });
    // What the person told us at sign-up. It is a request, not a permission:
    // access rights are granted on the server, never read from these preferences.
    const prefs: Record<string, string> = { accountType: input.accountType };
    if (input.accountType === "student" && input.grade !== undefined) {
      prefs["grade"] = String(input.grade);
    }
    if (input.accountType === "teacher" && input.school) prefs["school"] = input.school;
    await account.updatePrefs({ prefs });
    setUser(await account.get());
  }, []);

  const signOut = useCallback(async () => {
    await getAccount().deleteSession({ sessionId: "current" });
    setUser(null);
  }, []);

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
