import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Award, ClipboardCheck, Sparkles } from "lucide-react";
import { useMemo } from "react";

import {
  AppPage,
  AssignmentList,
  EmptyState,
  LevelBadge,
  Panel,
  StatCard,
} from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import { myAssignmentsQuery } from "@/lib/learning-queries";
import type { CbcLevel } from "@/lib/learning-schemas";

export const Route = createFileRoute("/_authenticated/assessments")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Assessments & Results",
      "Track CBC assignments, competency levels (EE/ME/AE/BE), and launch AI practice quizzes.",
    ),
  component: AssessmentsPage,
});

const LEVELS: Array<{ key: CbcLevel; label: string; description: string }> = [
  { key: "EE", label: "Exceeding Expectations", description: "Consistent mastery above strand targets." },
  { key: "ME", label: "Meeting Expectations", description: "Solid grasp of required competencies." },
  { key: "AE", label: "Approaching Expectations", description: "Progressing; needs focused practice." },
  { key: "BE", label: "Below Expectations", description: "Foundational revision recommended." },
];

function AssessmentsPage() {
  const configured = isSupabaseConfigured();
  const { data: assignments = [], isLoading } = useQuery({
    ...myAssignmentsQuery(),
    enabled: configured,
  });

  const stats = useMemo(() => {
    const total = assignments.length;
    const submitted = assignments.filter((a) => a.submitted || (a.submission_count ?? 0) > 0).length;
    const pending = assignments.filter((a) => (!a.is_teacher && !a.submitted) || (a.to_mark_count ?? 0) > 0).length;
    const graded = assignments.filter((a) => a.my_level !== null).length;

    const breakdown: Record<CbcLevel, number> = { EE: 0, ME: 0, AE: 0, BE: 0 };
    for (const a of assignments) {
      if (a.my_level && a.my_level in breakdown) {
        breakdown[a.my_level] += 1;
      }
    }
    return { total, submitted, pending, graded, breakdown };
  }, [assignments]);

  return (
    <AppPage
      title="Assessments & Results"
      intro="Monitor CBC assignments, competency-based grading levels, and revision quizzes."
      action={
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/assignments">
              Open Assignments <ArrowRight className="ml-1.5 size-4" />
            </Link>
          </Button>
          <Button asChild variant="hero" size="sm">
            <Link to="/nexus-ai">
              <Sparkles className="mr-1.5 size-4" /> Practice Quiz
            </Link>
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Assessments" value={stats.total} tone="blue" icon={ClipboardCheck} />
        <StatCard label="Submitted / Active" value={stats.submitted} tone="purple" />
        <StatCard label="Pending Action" value={stats.pending} tone="amber" />
        <StatCard label="Graded (CBC Level)" value={stats.graded} tone="emerald" icon={Award} />
      </div>

      <Panel
        title="CBC Competency Level Breakdown"
        intro="Counts calculated strictly from graded submissions in your database."
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LEVELS.map((lvl) => (
            <div
              key={lvl.key}
              className="rounded-2xl border border-border bg-background/50 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <LevelBadge level={lvl.key} />
                <span className="font-display text-2xl font-bold tabular-nums">
                  {stats.breakdown[lvl.key]}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium">{lvl.label}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{lvl.description}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel
        title="Assignments & Assessment Queue"
        intro="Click any assessment to submit work, view feedback, or grade learner responses."
      >
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading assessments…</p>
        ) : assignments.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No assessments available yet"
            description="When your teacher posts assignments or once Supabase is connected, they will appear here with live grading statuses."
            action={
              <Button asChild variant="hero" size="sm">
                <Link to="/nexus-ai">Generate a Practice Quiz with NEXUS AI</Link>
              </Button>
            }
          />
        ) : (
          <AssignmentList items={assignments} />
        )}
      </Panel>
    </AppPage>
  );
}
