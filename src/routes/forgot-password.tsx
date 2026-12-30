import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthCard, authInputClass, Field, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { describeAuthError } from "@/lib/auth-errors";
import { fieldErrors, forgotPasswordSchema, type FieldErrors } from "@/lib/auth-schemas";

export const Route = createFileRoute("/forgot-password")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Forgot Password — CBC NEXUS" },
      { name: "description", content: "Reset the password of your CBC NEXUS account." },
      { property: "og:title", content: "Forgot Password — CBC NEXUS" },
      { property: "og:description", content: "Reset the password of your CBC NEXUS account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = forgotPasswordSchema.safeParse({ email: email.trim() });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
    } catch (error) {
      setFormError(describeAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <AuthCard
        title="Check your email"
        intro="If an account uses that email, a link to choose a new password is on its way."
      >
        <Button asChild variant="glass" size="xl" className="w-full">
          <Link to="/login">Back to Sign In</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot password?" intro="Enter your email and we will send you a reset link.">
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
        <Button type="submit" variant="hero" size="xl" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="text-lilac underline-offset-4 hover:underline">
          Back to Sign In
        </Link>
      </p>
    </AuthCard>
  );
}
