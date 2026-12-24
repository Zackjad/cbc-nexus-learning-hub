import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { AuthCard, FormError } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { describeAuthError } from "@/lib/auth-errors";

export const Route = createFileRoute("/_authenticated/account")({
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
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery(context.userId)),
      context.queryClient.ensureQueryData(isAdminQuery(context.userId)),
    ]);
  },
  errorComponent: AccountError,
  notFoundComponent: AccountError,
  component: Page,
});

function AccountError() {
  return (
    <AuthCard title="My Account" intro="We could not load your account. Please try again.">
      <Button asChild variant="hero" size="xl" className="w-full">
        <Link to="/">Go home</Link>
      </Button>
    </AuthCard>
  );
}

function Page() {
  const { userId } = Route.useRouteContext();
  const { user, signOut } = useAuth();
  const { data: profile } = useSuspenseQuery(profileQuery(userId));
  const { data: isAdmin } = useSuspenseQuery(isAdminQuery(userId));
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const type = profile?.account_type;
  const name = profile?.full_name ?? "";
  const rows: [string, string][] = [
    ["Name", name || "Not set"],
    ["Email", profile?.email ?? user?.email ?? ""],
    ["Account type", type === "teacher" ? "Teacher" : type === "student" ? "Student" : "Not set"],
  ];
  if (profile?.grade != null) rows.push(["Grade", `Grade ${profile.grade}`]);
  if (profile?.school) rows.push(["School", profile.school]);
  if (isAdmin) rows.push(["Access", "Administrator"]);

  return (
    <AuthCard
      title={`Welcome, ${name || "learner"}`}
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
      {isAdmin ? (
        <Button asChild variant="hero" size="xl" className="mt-8 w-full">
          <Link to="/admin">Open Admin Portal</Link>
        </Button>
      ) : null}
      <Button
        variant="glass"
        size="xl"
        className={isAdmin ? "mt-3 w-full" : "mt-8 w-full"}
        onClick={async () => {
          try {
            await signOut();
            await navigate({ to: "/login", replace: true });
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
