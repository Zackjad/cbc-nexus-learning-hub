import type { ReactNode } from "react";

import { Logo } from "@/components/site/Logo";
import { Label } from "@/components/ui/label";

export function AuthCard({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section className="bg-aurora px-4 py-16 sm:py-24">
      <div className="mx-auto max-w-md rounded-[2rem] border border-border bg-gradient-panel p-6 shadow-card sm:p-10">
        <Logo variant="stacked" showTagline className="w-full" />
        <h1 className="mt-6 text-center text-3xl font-bold">{title}</h1>
        {intro ? <p className="mt-3 text-center text-muted-foreground">{intro}</p> : null}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

export function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm"
    >
      {message}
    </p>
  );
}

export const authInputClass = "h-12 rounded-xl bg-background/60 px-4";
