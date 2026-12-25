import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, CheckCircle2, ClipboardList, PenLine, Users } from "lucide-react";

import { AppError, AppPage, AssignmentList, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { dashboardSummaryQuery, myAssignmentsQuery, myClassesQuery } from "@/lib/learning-queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => appHead("Dashboard", "Your CBC NEXUS classes and assignments at a glance."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(dashboardSummaryQuery()),
      context.queryClient.ensureQueryData(myClassesQuery()),
      context.queryClient.ensureQueryData(myAssignmentsQuery()),
    ]);
  },
  errorComponent: () => <AppError message="We could not load your dashboard." />,
  notFoundComponent: () => <AppError message="We could not load your dashboard." />,
  component: Page,
});

function Page() {
  const { userId } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(userId));
  const { data: summary } = useSuspenseQuery(dashboardSummaryQuery());
  const { data: classes } = useSuspenseQuery(myClassesQuery());
  const { data: assignments } = useSuspenseQuery(myAssignmentsQuery());

  // Which layout to show. What a person may do is decided by the database, not by this.
  const teacher = profile?.account_type === "teacher";
  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0] || "there";

  const stats = teacher
    ? [
        { label: "Classes you teach", value: summary.classes_teaching, icon: BookOpen },
        { label: "Learners in your classes", value: summary.students, icon: Users },
        { label: "Answers to mark", value: summary.to_mark, icon: PenLine },
      ]
    : [
        { label: "Classes joined", value: summary.classes_joined, icon: BookOpen },
        { label: "Assignments to do", value: summary.todo, icon: ClipboardList },
        { label: "Marked work", value: summary.marked, icon: CheckCircle2 },
      ];

  const needsAction = assignments.filter((a) =>
    a.is_teacher ? (a.to_mark_count ?? 0) > 0 : !a.submitted,
  );
  const shown = (needsAction.length > 0 ? needsAction : assignments).slice(0, 5);

  return (
    <AppPage
      title={`Welcome back, ${firstName}`}
      intro={
        teacher
          ? "Here is what is happening in your classes."
          : "Here is where you are in your learning."
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          title={needsAction.length > 0 ? (teacher ? "Waiting for you to mark" : "To do next") : "Recent assignments"}
          action={
            <Link to="/assignments" className="text-sm text-lilac underline-offset-4 hover:underline">
              See all
            </Link>
          }
        >
          {shown.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No assignments yet">
              {teacher
                ? "Open one of your classes to set the first assignment."
                : "Assignments from your teachers will appear here."}
            </EmptyState>
          ) : (
            <AssignmentList items={shown} />
          )}
        </Panel>

        <Panel
          title="Your classes"
          action={
            <Link to="/classes" className="text-sm text-lilac underline-offset-4 hover:underline">
              See all
            </Link>
          }
        >
          {classes.length === 0 ? (
            <EmptyState icon={BookOpen} title="No classes yet">
              <p>
                {teacher
                  ? "Create a class and share its code with your learners."
                  : "Ask your teacher for a class code to join."}
              </p>
              <Button asChild variant="hero" className="mt-4">
                <Link to="/classes">{teacher ? "Create a class" : "Join a class"}</Link>
              </Button>
            </EmptyState>
          ) : (
            <ul className="grid gap-2">
              {classes.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <Link
                    to="/classes/$classId"
                    params={{ classId: c.id }}
                    className="block rounded-2xl border border-border bg-background/50 px-4 py-3 transition-colors hover:border-accent-strong"
                  >
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {c.subject} · Grade {c.grade}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </AppPage>
  );
}
