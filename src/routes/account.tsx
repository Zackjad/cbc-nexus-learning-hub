import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { AuthCard, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { describeAuthError } from "@/lib/appwrite";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "My Account — CBC NEXUS" },
      { name: "description", content: "Your CBC NEXUS account details." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "My Account — CBC NEXUS" },
      { property: "og:description", content: "Your CBC NEXUS account details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <AuthCard title="My Account">
        <p className="text-center text-muted-foreground">Loading your account…</p>
      </AuthCard>
    );
  }

  if (!user) {
    return (
      <AuthCard title="Please sign in" intro="You need to sign in to see your account.">
        <Button asChild variant="hero" size="xl" className="w-full">
          <Link to="/login">Sign In</Link>
        </Button>
      </AuthCard>
    );
  }

  const type = user.prefs["accountType"];
  const rows: [string, string][] = [
    ["Name", user.name],
    ["Email", user.email],
    ["Account type", type === "teacher" ? "Teacher" : type === "student" ? "Student" : "Not set"],
  ];
  if (typeof user.prefs["grade"] === "string") rows.push(["Grade", `Grade ${user.prefs["grade"]}`]);
  if (typeof user.prefs["school"] === "string") rows.push(["School", user.prefs["school"]]);

  return (
    <AuthCard
      title={`Welcome, ${user.name || "learner"}`}
      intro="Your dashboard is being built. For now, here are your account details."
    >
      <FormError message={error} />
      <dl className="grid gap-3">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 rounded-xl border border-border bg-background/60 px-4 py-3 text-sm"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="truncate text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <Button
        variant="glass"
        size="xl"
        className="mt-8 w-full"
        onClick={async () => {
          try {
            await signOut();
            await navigate({ to: "/" });
          } catch (e) {
            setError(describeAuthError(e));
          }
        }}
      >
        Sign Out
      </Button>
    </AuthCard>
  );
}
