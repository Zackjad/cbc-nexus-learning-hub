import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileText,
  GraduationCap,
  History,
  PenLine,
  Presentation,
  ShieldCheck,
  Users,
} from "lucide-react";

import { accountTypeLabel, RoleBadge } from "@/components/app/admin-parts";
import { AppError, AppPage, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { adminActivityQuery, adminOverviewQuery, adminUsersQuery } from "@/lib/admin-queries";
import { appHead } from "@/lib/app-head";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => appHead("Admin Portal", "Live CBC NEXUS totals for administrators."),
  loader: async ({ context }) => {
    if (!context.isAdmin) return;
    await Promise.all([
      context.queryClient.ensureQueryData(adminOverviewQuery()),
      context.queryClient.ensureQueryData(adminUsersQuery()),
      context.queryClient.ensureQueryData(adminActivityQuery()),
    ]);
  },
  errorComponent: () => <AppError message="We could not load the admin overview." />,
  notFoundComponent: () => <AppError message="We could not load the admin overview." />,
  component: Page,
});

function SignupChart({ days }: { days: { day: string; count: number }[] }) {
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const max = Math.max(1, ...days.map((d) => d.count));
  const first = days[0];
  const last = days.at(-1);

  return (
    <Panel title="New accounts, last 30 days">
      <p className="-mt-2 text-sm text-muted-foreground">
        {total} new {total === 1 ? "account" : "accounts"} in this period.
      </p>
      <div
        role="img"
        aria-label={`New accounts per day over the last 30 days, ${total} in total`}
        className="mt-5 grid h-40 grid-flow-col auto-cols-fr items-end gap-1"
      >
        {days.map((d) => (
          <div
            key={d.day}
            title={`${format(new Date(`${d.day}T00:00:00`), "d MMM")}: ${d.count}`}
            className={
              d.count > 0 ? "rounded-t-md bg-gradient-brand" : "rounded-t-md bg-accent/60"
            }
            style={{ height: d.count > 0 ? `${Math.max(8, (d.count / max) * 100)}%` : "3px" }}
          />
        ))}
      </div>
      {first && last ? (
        <div className="mt-2 grid grid-cols-2 text-xs text-muted-foreground">
          <span>{format(new Date(`${first.day}T00:00:00`), "d MMM")}</span>
          <span className="text-right">{format(new Date(`${last.day}T00:00:00`), "d MMM")}</span>
        </div>
      ) : null}
    </Panel>
  );
}

function Page() {
  const { data: o } = useSuspenseQuery(adminOverviewQuery());
  const { data: users } = useSuspenseQuery(adminUsersQuery());
  const { data: activity } = useSuspenseQuery(adminActivityQuery());

  const stats = [
    { label: "Total users", value: o.users, icon: Users },
    { label: "Students", value: o.students, icon: GraduationCap },
    { label: "Teachers", value: o.teachers, icon: Presentation },
    { label: "Administrators", value: o.admins, icon: ShieldCheck },
    { label: "Classes", value: o.classes, icon: BookOpen },
    { label: "Lessons", value: o.lessons, icon: FileText },
    { label: "Assignments", value: o.assignments, icon: ClipboardList },
    { label: "Answers sent", value: o.submissions, icon: PenLine },
    { label: "Answers marked", value: o.marked, icon: CheckCircle2 },
  ];

  return (
    <AppPage title="Admin Portal" intro="Live figures from the whole platform.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <SignupChart days={o.signups} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Newest accounts"
          action={
            <Link to="/admin/users" className="text-sm text-lilac underline-offset-4 hover:underline">
              See all
            </Link>
          }
        >
          {users.length === 0 ? (
            <EmptyState icon={Users} title="No accounts yet" />
          ) : (
            <ul className="grid gap-2">
              {users.slice(0, 5).map((u) => (
                <li
                  key={u.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border bg-background/50 px-4 py-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{u.full_name || "No name"}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {accountTypeLabel(u.account_type)} · {format(new Date(u.created_at), "d MMM yyyy")}
                    </span>
                  </span>
                  <RoleBadge roles={u.roles} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Admin activity">
          {activity.length === 0 ? (
            <EmptyState icon={History} title="Nothing recorded yet">
              Changes to administrator access will be listed here.
            </EmptyState>
          ) : (
            <ul className="grid gap-2">
              {activity.map((a) => (
                <li key={a.id} className="rounded-2xl border border-border bg-background/50 px-4 py-3">
                  <span className="block font-medium">
                    {a.actor_name || "An administrator"}{" "}
                    {a.action === "admin_granted" ? "gave admin access to" : "removed admin access from"}{" "}
                    {a.target_name || a.target_email || "a deleted account"}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {format(new Date(a.created_at), "d MMM yyyy, HH:mm")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </AppPage>
  );
}
