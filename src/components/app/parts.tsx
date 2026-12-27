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
  maxWidth = "max-w-[1440px]",
  children,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  maxWidth?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto px-4 py-6 sm:px-6 lg:px-8", maxWidth)}>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
          {intro ? <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">{intro}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="mt-6 grid gap-5">{children}</div>
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  intro,
  action,
  className,
  children,
}: {
  title?: string;
  subtitle?: string;
  intro?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const helper = subtitle ?? intro;
  return (
    <section
      className={cn(
        "rounded-2xl border border-border bg-card/90 p-5 shadow-card backdrop-blur-sm",
        className,
      )}
    >
      {title ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold tracking-tight">{title}</h2>
            {helper ? <p className="mt-0.5 text-xs text-muted-foreground">{helper}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type KpiTone = "blue" | "purple" | "amber" | "emerald" | "cyan";

const TONE_CLASS: Record<KpiTone, string> = {
  blue: "kpi-blue",
  purple: "kpi-purple",
  amber: "kpi-amber",
  emerald: "kpi-emerald",
  cyan: "kpi-cyan",
};

const ICON_TONE: Record<KpiTone, string> = {
  blue: "text-electric-blue",
  purple: "text-lilac",
  amber: "text-amber-accent",
  emerald: "text-emerald-accent",
  cyan: "text-cyan-accent",
};

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "purple",
}: {
  label: string;
  value: number | string;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: KpiTone;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-2xl border p-5 transition-colors",
        TONE_CLASS[tone],
      )}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground/85">{label}</p>
        <p className="mt-2 font-display text-2xl font-bold tabular-nums tracking-tight sm:text-3xl">
          {value}
        </p>
        {sublabel ? (
          <p className="mt-1 truncate text-xs text-muted-foreground">{sublabel}</p>
        ) : null}
      </div>
      {Icon ? <Icon className={cn("mt-0.5 size-6 shrink-0", ICON_TONE[tone])} aria-hidden /> : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="grid justify-items-center gap-2 rounded-xl border border-dashed border-border/80 bg-background/35 px-4 py-8 text-center">
      <Icon className="size-7 text-lilac/80" aria-hidden />
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description ? (
        <p className="max-w-md text-xs text-muted-foreground sm:text-sm">{description}</p>
      ) : null}
      {children ? (
        <div className="max-w-md text-xs text-muted-foreground sm:text-sm">{children}</div>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

const statusTag = "inline-flex shrink-0 items-center text-xs font-semibold whitespace-nowrap";

export function LevelBadge({ level }: { level: CbcLevel }) {
  const good = level === "EE" || level === "ME";
  return (
    <span
      title={CBC_LEVEL_LABELS[level]}
      className={cn(statusTag, good ? "text-emerald-accent" : "text-amber-accent")}
    >
      {level} · {CBC_LEVEL_LABELS[level]}
    </span>
  );
}

function assignmentStatus(a: AssignmentRow) {
  if (a.is_teacher) {
    const waiting = a.to_mark_count ?? 0;
    return waiting > 0 ? (
      <span className={cn(statusTag, "text-amber-accent")}>{waiting} pending</span>
    ) : (
      <span className={cn(statusTag, "text-muted-foreground")}>
        {a.submission_count ?? 0} submitted
      </span>
    );
  }
  if (a.my_level) return <LevelBadge level={a.my_level} />;
  if (a.submitted) return <span className={cn(statusTag, "text-emerald-accent")}>Submitted</span>;
  return <span className={cn(statusTag, "text-amber-accent")}>Pending</span>;
}

export function formatDue(due: string | null) {
  return due ? `Due ${format(new Date(due), "d MMM yyyy, HH:mm")}` : "No due date";
}

export function AssignmentList({ items }: { items: AssignmentRow[] }) {
  return (
    <ul className="divide-y divide-border/70">
      {items.map((a) => (
        <li key={a.id}>
          <Link
            to="/assignments/$assignmentId"
            params={{ assignmentId: a.id }}
            className="grid gap-2 py-3.5 transition-colors hover:bg-accent/25 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-2"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{a.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {a.class_name} · {formatDue(a.due_at)}
              </span>
            </span>
            <span>{assignmentStatus(a)}</span>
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
        className="mt-6 inline-flex rounded-xl bg-gradient-brand px-6 py-2.5 text-sm font-medium text-primary-foreground shadow-glow"
      >
        Back to Dashboard
      </Link>
    </div>
  );
}

/** Crisp geometric rocket illustration used on the Student Welcome Card (inspired by reference screenshot 3). */
export function WelcomeRocketGraphic() {
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden
      className="size-24 shrink-0 drop-shadow-[0_0_20px_rgba(168,85,247,0.55)] sm:size-28"
    >
      <defs>
        <linearGradient id="cbcRocketBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F8FAFC" />
          <stop offset="60%" stopColor="#C4B5FD" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="cbcRocketFlame" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="55%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="28" r="2.2" fill="#22D3EE" opacity="0.85" />
      <circle cx="96" cy="24" r="2.8" fill="#E879F9" opacity="0.85" />
      <circle cx="102" cy="78" r="2" fill="#38BDF8" opacity="0.8" />
      <circle cx="18" cy="88" r="1.8" fill="#C4B5FD" opacity="0.7" />
      <g transform="rotate(42 60 60)">
        <path d="M51 82 L60 106 L69 82 Z" fill="url(#cbcRocketFlame)" />
        <path d="M44 68 L31 82 L44 79 Z" fill="#3B82F6" />
        <path d="M76 68 L89 82 L76 79 Z" fill="#3B82F6" />
        <path
          d="M60 18 C73 32 77 54 75 80 L45 80 C43 54 47 32 60 18 Z"
          fill="url(#cbcRocketBody)"
        />
        <path d="M60 18 C67 26 70 33 71 39 L49 39 C50 33 53 26 60 18 Z" fill="#7C3AED" />
        <circle cx="60" cy="54" r="9" fill="#0F172A" stroke="#22D3EE" strokeWidth="2.5" />
        <circle cx="57" cy="51" r="2.4" fill="#38BDF8" opacity="0.7" />
      </g>
    </svg>
  );
}
