import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthCard, authInputClass, Field, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { isAdminQuery } from "@/lib/account-queries";
import { describeAuthError } from "@/lib/auth-errors";
import { fieldErrors, loginSchema, type FieldErrors } from "@/lib/auth-schemas";

export const Route = createFileRoute("/admin-login")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Admin Sign In — CBC NEXUS" },
      { name: "description", content: "Secure sign in for CBC NEXUS administrators." },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = loginSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setErrors({});
    setBusy(true);
    try {
      if (!isSupabaseConfigured()) {
        setFormError("Admin sign in is unavailable until CBC NEXUS Cloud is connected.");
        return;
      }
      const user = await signIn(parsed.data.email, parsed.data.password);
      const isAdmin = await queryClient.fetchQuery(isAdminQuery(user.id));
      if (!isAdmin) {
        setFormError(
          "This account does not have administrator access. Contact an existing administrator for help.",
        );
        return;
      }
      await navigate({ to: "/admin" });
    } catch (error) {
      setFormError(describeAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Admin Portal" intro="Sign in with your administrator account.">
      <div className="mb-6 flex items-center justify-center gap-2 rounded-xl border border-cyan-accent/25 bg-cyan-accent/5 px-4 py-3 text-sm text-cyan-accent">
        <ShieldCheck className="size-4" aria-hidden />
        <span>Secure administrator access</span>
      </div>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <FormError message={formError} />
        <Field id="email" label="Administrator email" error={errors["email"]}>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors["email"])}
            className={authInputClass}
          />
        </Field>
        <Field id="password" label="Password" error={errors["password"]}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors["password"])}
            className={authInputClass}
          />
        </Field>
        <div className="text-right text-sm">
          <Link to="/forgot-password" className="text-lilac underline-offset-4 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="hero" size="xl" disabled={busy}>
          {busy ? "Verifying access…" : "Sign In to Admin Portal"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Not an administrator?{" "}
        <Link to="/login" className="text-lilac underline-offset-4 hover:underline">
          Go to standard sign in
        </Link>
      </p>
    </AuthCard>
  );
}
