import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { AuthCard, authInputClass, Field, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeAuthError, getAccount } from "@/lib/appwrite";
import { fieldErrors, resetPasswordSchema, type FieldErrors } from "@/lib/auth-schemas";

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search): { userId?: string; secret?: string } => {
    const userId = search["userId"];
    const secret = search["secret"];
    return {
      ...(typeof userId === "string" ? { userId } : {}),
      ...(typeof secret === "string" ? { secret } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Choose a New Password — CBC NEXUS" },
      { name: "description", content: "Choose a new password for your CBC NEXUS account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Choose a New Password — CBC NEXUS" },
      { property: "og:description", content: "Choose a new password for your CBC NEXUS account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { userId, secret } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (!userId || !secret) {
    return (
      <AuthCard
        title="Reset link not valid"
        intro="This link is incomplete or has expired. Please request a new one."
      >
        <Button asChild variant="hero" size="xl" className="w-full">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </AuthCard>
    );
  }

  if (done) {
    return (
      <AuthCard title="Password changed" intro="You can now sign in with your new password.">
        <Button asChild variant="hero" size="xl" className="w-full">
          <Link to="/login">Sign In</Link>
        </Button>
      </AuthCard>
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!userId || !secret) return;
    setFormError(null);
    const parsed = resetPasswordSchema.safeParse({ password, confirm });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await getAccount().updateRecovery({ userId, secret, password: parsed.data.password });
      setDone(true);
    } catch (error) {
      setFormError(describeAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <FormError message={formError} />
        <Field id="password" label="New password" error={errors["password"]}>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors["password"])}
            className={authInputClass}
          />
        </Field>
        <Field id="confirm" label="Repeat new password" error={errors["confirm"]}>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            aria-invalid={Boolean(errors["confirm"])}
            className={authInputClass}
          />
        </Field>
        <Button type="submit" variant="hero" size="xl" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthCard>
  );
}
