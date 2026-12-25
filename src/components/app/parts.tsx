import { Link } from "@tanstack/react-router";
import { format } from "date-fns";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { AssignmentRow } from "@/lib/learning-queries";
import { CBC_LEVEL_LABELS, type CbcLevel } from "@/lib/learning-schemas";
import { cn } from "@/lib/utils";

export function AppPage({
  title,
  intro,
  action,
  children,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
          {intro ? <p className="mt-2 text-muted-foreground">{intro}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-8 grid gap-6">{children}</div>
    </div>
  );
}

export function Panel({
  title,
  action,
  className,
  children,
}: {
  title?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-3xl border border-border bg-gradient-panel p-5 shadow-card sm:p-6",
        className,
      )}
    >
      {title ? (
        <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <h2 className="truncate text-xl font-semibold">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border border-border bg-gradient-panel p-6 shadow-card">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-1 font-display text-3xl font-bold">{value}</p>
      </div>
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-lilac">
        <Icon className="size-6" aria-hidden />
      </span>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-border px-4 py-10 text-center">
      <Icon className="size-8 text-lilac" aria-hidden />
      <p className="font-medium">{title}</p>
      {children ? <div className="max-w-md text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

const pill = "inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-semibold";

export function LevelBadge({ level }: { level: CbcLevel }) {
  const good = level === "EE" || level === "ME";
  return (
    <span
      title={CBC_LEVEL_LABELS[level]}
      className={cn(pill, good ? "border-success/50 text-success" : "border-lilac/50 text-lilac")}
    >
      {level} · {CBC_LEVEL_LABELS[level]}
    </span>
  );
}

function status(a: AssignmentRow) {
  if (a.is_teacher) {
    const waiting = a.to_mark_count ?? 0;
    return waiting > 0 ? (
      <span className={cn(pill, "border-accent-strong text-foreground")}>{waiting} to mark</span>
    ) : (
      <span className={cn(pill, "border-border text-muted-foreground")}>
        {a.submission_count ?? 0} answered
      </span>
    );
  }
  if (a.my_level) return <LevelBadge level={a.my_level} />;
  if (a.submitted)
    return <span className={cn(pill, "border-success/50 text-success")}>Submitted</span>;
  return <span className={cn(pill, "border-accent-strong text-foreground")}>To do</span>;
}

export function formatDue(due: string | null) {
  return due ? `Due ${format(new Date(due), "d MMM yyyy, HH:mm")}` : "No due date";
}

export function AssignmentList({ items }: { items: AssignmentRow[] }) {
  return (
    <ul className="grid gap-2">
      {items.map((a) => (
        <li key={a.id}>
          <Link
            to="/assignments/$assignmentId"
            params={{ assignmentId: a.id }}
            className="grid gap-2 rounded-2xl border border-border bg-background/50 px-4 py-3 transition-colors hover:border-accent-strong sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{a.title}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {a.class_name} · {formatDue(a.due_at)}
              </span>
            </span>
            <span>{status(a)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function AppError({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold">{message}</h1>
      <Link
        to="/dashboard"
        className="mt-6 inline-flex rounded-full bg-gradient-brand px-6 py-3 text-sm font-medium text-primary-foreground"
      >
        Back to Dashboard
      </Link>
    </div>
  );
}
