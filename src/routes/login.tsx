import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthCard, authInputClass, Field, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { describeAuthError } from "@/lib/auth-errors";
import { fieldErrors, loginSchema, type FieldErrors } from "@/lib/auth-schemas";

export const Route = createFileRoute("/login")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Sign In — CBC NEXUS" },
      { name: "description", content: "Sign in to your CBC NEXUS student or teacher account." },
      { property: "og:title", content: "Sign In — CBC NEXUS" },
      {
        property: "og:description",
        content: "Sign in to your CBC NEXUS student or teacher account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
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
      await signIn(parsed.data.email, parsed.data.password);
      await navigate({ to: "/dashboard" });
    } catch (error) {
      setFormError(describeAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Welcome Back" intro="Sign in to continue learning.">
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <FormError message={formError} />
        <Field id="email" label="Email" error={errors["email"]}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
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
          {busy ? "Signing in…" : "Sign In"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to CBC NEXUS?{" "}
        <Link to="/register" className="text-lilac underline-offset-4 hover:underline">
          Create Account
        </Link>
      </p>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Administrator?{" "}
        <Link to="/admin-login" className="text-lilac underline-offset-4 hover:underline">
          Sign in to the Admin Portal
        </Link>
      </p>
    </AuthCard>
  );
}
