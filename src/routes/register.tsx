import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { GraduationCap, Presentation } from "lucide-react";
import { useState, type FormEvent } from "react";

import { AuthCard, authInputClass, Field, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { describeAuthError } from "@/lib/auth-errors";
import {
  fieldErrors,
  GRADES,
  registerSchema,
  type AccountType,
  type FieldErrors,
} from "@/lib/auth-schemas";

export const Route = createFileRoute("/register")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Create Account — CBC NEXUS" },
      { name: "description", content: "Create a CBC NEXUS account as a student or a teacher." },
      { property: "og:title", content: "Create Account — CBC NEXUS" },
      {
        property: "og:description",
        content: "Create a CBC NEXUS account as a student or a teacher.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

const types = [
  { value: "student", label: "Student", icon: GraduationCap },
  { value: "teacher", label: "Teacher", icon: Presentation },
] as const;

function Page() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState<AccountType>("student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [grade, setGrade] = useState("");
  const [school, setSchool] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = registerSchema.safeParse({
      accountType,
      fullName,
      email: email.trim(),
      password,
      ...(accountType === "student" && grade ? { grade: Number(grade) } : {}),
      ...(accountType === "teacher" ? { school } : {}),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const outcome = await register(parsed.data);
      if (outcome === "confirm-email") setConfirmEmail(true);
      else await navigate({ to: "/dashboard" });
    } catch (error) {
      setFormError(describeAuthError(error));
    } finally {
      setBusy(false);
    }
  }

  if (confirmEmail) {
    return (
      <AuthCard
        title="Check your email"
        intro="We sent you a link to confirm your email address. Open it to finish creating your account."
      >
        <Button asChild variant="glass" size="xl" className="w-full">
          <Link to="/login">Back to Sign In</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create your account" intro="Join CBC NEXUS as a student or a teacher.">
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <FormError message={formError} />
        <fieldset>
          <legend className="mb-2 text-sm font-medium">I am a</legend>
          <div className="grid grid-cols-2 gap-3">
            {types.map((t) => (
              <label
                key={t.value}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-background/60 px-4 py-3 text-sm font-medium text-muted-foreground transition-colors has-checked:border-accent-strong has-checked:bg-accent has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <input
                  type="radio"
                  name="accountType"
                  value={t.value}
                  checked={accountType === t.value}
                  onChange={() => setAccountType(t.value)}
                  className="sr-only"
                />
                <t.icon className="size-4" aria-hidden /> {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field id="fullName" label="Full name" error={errors["fullName"]}>
          <Input
            id="fullName"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={Boolean(errors["fullName"])}
            className={authInputClass}
          />
        </Field>
        {accountType === "student" ? (
          <Field id="grade" label="Grade" error={errors["grade"]}>
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger id="grade" className={authInputClass}>
                <SelectValue placeholder="Choose your grade" />
              </SelectTrigger>
              <SelectContent>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={String(g)}>
                    Grade {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <Field id="school" label="School" error={errors["school"]}>
            <Input
              id="school"
              autoComplete="organization"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              aria-invalid={Boolean(errors["school"])}
              className={authInputClass}
            />
          </Field>
        )}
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
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(errors["password"])}
            className={authInputClass}
          />
        </Field>
        <Button type="submit" variant="hero" size="xl" disabled={busy}>
          {busy ? "Creating account…" : "Create Account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="text-lilac underline-offset-4 hover:underline">
          Sign In
        </Link>
      </p>
    </AuthCard>
  );
}
