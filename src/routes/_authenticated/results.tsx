import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Award, Download, Eye, FileText, Plus } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  academicDb,
  academicTermsQuery,
  gradingScalesQuery,
  resolveGradingLevel,
  studentResultsQuery,
} from "@/lib/academic-queries";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import { myClassesQuery } from "@/lib/learning-queries";
import { CBC_SUBJECTS } from "@/lib/platform-queries";
import { downloadCsv, printReportPdf } from "@/lib/report-export";

export const Route = createFileRoute("/_authenticated/results")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Results & Academic Performance",
      "Track CBC scores, configurable performance levels, subject trends, and downloadable PDF/CSV report cards.",
    ),
  component: ResultsPage,
});

function ResultsPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured && Boolean(userId) });
  const { data: isAdmin = false } = useQuery({ ...isAdminQuery(userId), enabled: configured && Boolean(userId) });
  const isStaff = isAdmin || profile?.account_type === "teacher" || !configured;

  const { data: results = [] } = useQuery(studentResultsQuery());
  const { data: scales = [] } = useQuery(gradingScalesQuery());
  const { data: terms = [] } = useQuery(academicTermsQuery());
  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });

  const [subjectFilter, setSubjectFilter] = useState("all");
  const [termFilter, setTermFilter] = useState("all");

  // Teacher add result form
  const [studentId, setStudentId] = useState("");
  const [classId, setClassId] = useState("");
  const [termId, setTermId] = useState("");
  const [grade, setGrade] = useState("10");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [title, setTitle] = useState("");
  const [score, setScore] = useState("");
  const [maxScore, setMaxScore] = useState("100");
  const [comment, setComment] = useState("");

  const visible = useMemo(() => {
    return results.filter((r) => {
      if (!isStaff && (!r.published || (userId && r.student_id !== userId))) return false;
      if (subjectFilter !== "all" && r.subject !== subjectFilter) return false;
      if (termFilter !== "all" && r.term_id !== termFilter) return false;
      return true;
    });
  }, [results, isStaff, userId, subjectFilter, termFilter]);

  const avgPct = useMemo(() => {
    if (visible.length === 0) return null;
    const sum = visible.reduce((acc, r) => acc + (Number(r.score) / Math.max(1, Number(r.max_score))) * 100, 0);
    return Math.round((sum / visible.length) * 10) / 10;
  }, [visible]);

  const overallLevel = avgPct != null ? resolveGradingLevel(avgPct, scales) : null;

  const subjectChart = useMemo(() => {
    const map = new Map<string, { subject: string; sum: number; count: number }>();
    for (const r of visible) {
      const pct = (Number(r.score) / Math.max(1, Number(r.max_score))) * 100;
      const cur = map.get(r.subject) ?? { subject: r.subject, sum: 0, count: 0 };
      cur.sum += pct;
      cur.count += 1;
      map.set(r.subject, cur);
    }
    return [...map.values()].map((item) => ({
      subject: item.subject,
      average: Math.round((item.sum / item.count) * 10) / 10,
    }));
  }, [visible]);

  const addResult = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) throw new Error("Connect Supabase to record results.");
      const s = Number(score);
      const m = Math.max(1, Number(maxScore));
      const pct = (s / m) * 100;
      const level = resolveGradingLevel(pct, scales);
      const { error } = await academicDb().from("student_results").insert({
        student_id: studentId.trim(),
        class_id: classId || null,
        term_id: termId || null,
        grade: Number(grade),
        subject,
        assessment_title: title.trim(),
        source_type: "manual",
        score: s,
        max_score: m,
        level_code: level?.code ?? null,
        teacher_comment: comment.trim() || null,
        published: false,
      });
      if (error) throw new Error(error.message ?? "Could not save result.");
    },
    onSuccess: async () => {
      setTitle("");
      setScore("");
      setComment("");
      await queryClient.invalidateQueries({ queryKey: ["student-results"] });
      toast.success("Result saved (unpublished draft)");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const togglePublish = useMutation({
    mutationFn: async (input: { id: string; published: boolean }) => {
      const { error } = await academicDb()
        .from("student_results")
        .update({
          published: input.published,
          published_at: input.published ? new Date().toISOString() : null,
          published_by: input.published ? userId : null,
        })
        .eq("id", input.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["student-results"] });
      toast.success("Publication status updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!studentId.trim() || !title.trim() || score === "") {
      toast.error("Student ID, assessment title, and score are required.");
      return;
    }
    addResult.mutate();
  }

  function exportCsv() {
    downloadCsv(
      "cbc-nexus-academic-results.csv",
      ["Subject", "Grade", "Assessment", "Score", "Max", "Percent", "Level", "Comment", "Published"],
      visible.map((r) => [
        r.subject,
        r.grade,
        r.assessment_title,
        r.score,
        r.max_score,
        `${Math.round((Number(r.score) / Math.max(1, Number(r.max_score))) * 100)}%`,
        r.level_code ?? "",
        r.teacher_comment ?? "",
        r.published ? "Yes" : "Draft",
      ]),
    );
  }

  function exportReportCardPdf() {
    printReportPdf({
      title: "CBC Academic Report Card",
      subtitle: profile?.full_name
        ? `Learner: ${profile.full_name} · ${visible.length} recorded assessments`
        : `${visible.length} recorded assessments`,
      summary: [
        { label: "Average Score", value: avgPct == null ? "—" : `${avgPct}%` },
        { label: "Performance Level", value: overallLevel ? `${overallLevel.code} (${overallLevel.label})` : "—" },
        { label: "Assessments", value: String(visible.length) },
      ],
      headers: ["Subject", "Assessment", "Score", "Percentage", "CBC Level", "Teacher Comment"],
      rows: visible.map((r) => {
        const pct = Math.round((Number(r.score) / Math.max(1, Number(r.max_score))) * 100);
        return [
          r.subject,
          r.assessment_title,
          `${r.score} / ${r.max_score}`,
          `${pct}%`,
          r.level_code ?? resolveGradingLevel(pct, scales)?.code ?? "—",
          r.teacher_comment ?? "—",
        ];
      }),
    });
  }

  return (
    <AppPage
      title="Results & Academic Performance"
      intro="Published assessment results, configurable CBC performance levels, progress charts, and printable report cards."
      action={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="mr-1.5 size-4" /> Export CSV
          </Button>
          <Button variant="hero" size="sm" onClick={exportReportCardPdf}>
            <FileText className="mr-1.5 size-4" /> Report Card PDF
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Average Score"
          value={avgPct == null ? "—" : `${avgPct}%`}
          tone="blue"
          icon={Award}
        />
        <StatCard
          label="CBC Level"
          value={overallLevel?.code ?? "—"}
          sublabel={overallLevel?.label ?? "From configurable scale"}
          tone="purple"
        />
        <StatCard label="Recorded Assessments" value={visible.length} tone="emerald" />
        <StatCard
          label="Grading Bands"
          value={scales.filter((s) => s.is_active).length}
          sublabel="Admin-configurable"
          tone="amber"
        />
      </div>

      {isStaff ? (
        <Panel title="Record Student Result" subtitle="Saved as unpublished draft until you authorize publication.">
          <form onSubmit={onSubmit} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                placeholder="Student UUID"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="bg-background/60"
              />
              <Input
                placeholder="Assessment title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="bg-background/60"
              />
              <Select value={grade} onValueChange={setGrade}>
                <SelectTrigger className="bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GRADES.map((g) => (
                    <SelectItem key={g} value={String(g)}>
                      Grade {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={subject} onValueChange={setSubject}>
                <SelectTrigger className="bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CBC_SUBJECTS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Input
                type="number"
                placeholder="Score"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                className="bg-background/60 tabular-nums"
              />
              <Input
                type="number"
                placeholder="Max score"
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                className="bg-background/60 tabular-nums"
              />
              <Select value={classId || "none"} onValueChange={(v) => setClassId(v === "none" ? "" : v)}>
                <SelectTrigger className="bg-background/60">
                  <SelectValue placeholder="Class" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No class</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={termId || "none"} onValueChange={(v) => setTermId(v === "none" ? "" : v)}>
                <SelectTrigger className="bg-background/60">
                  <SelectValue placeholder="Term" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No term</SelectItem>
                  {terms.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({t.academic_year})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="Teacher comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div>
              <Button type="submit" variant="hero" disabled={!configured || addResult.isPending}>
                <Plus className="mr-1.5 size-4" /> Save Draft Result
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      <Panel
        title="Subject Performance Progress"
        action={
          <div className="flex flex-wrap gap-2">
            <Select value={subjectFilter} onValueChange={setSubjectFilter}>
              <SelectTrigger className="w-40 bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {CBC_SUBJECTS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={termFilter} onValueChange={setTermFilter}>
              <SelectTrigger className="w-36 bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      >
        {subjectChart.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No published results yet"
            description="Once teachers publish assessment and examination results, subject performance charts and report cards appear here."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subjectChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="subject" tick={{ fill: "#A1A1AA", fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fill: "#A1A1AA", fontSize: 12 }} />
                <Tooltip contentStyle={{ backgroundColor: "#0F172A", borderColor: "#334155" }} />
                <Bar dataKey="average" name="Average %" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <Panel title={`Assessment Results (${visible.length})`}>
        {visible.length === 0 ? (
          <p className="text-sm text-muted-foreground">No assessment entries match the selected filters.</p>
        ) : (
          <div className="grid gap-2.5">
            {visible.map((r) => {
              const pct = Math.round((Number(r.score) / Math.max(1, Number(r.max_score))) * 100);
              const lvl = resolveGradingLevel(pct, scales);
              return (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">
                      {r.assessment_title} · <span className="text-lilac">{r.subject}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Grade {r.grade} · {r.score}/{r.max_score} ({pct}%)
                      {r.teacher_comment ? ` · “${r.teacher_comment}”` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{r.level_code ?? lvl?.code ?? "—"}</Badge>
                    <Badge variant="outline">
                      {r.published ? "Published" : "Draft"}
                    </Badge>
                    {isStaff ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => togglePublish.mutate({ id: r.id, published: !r.published })}
                      >
                        <Eye className="mr-1 size-3.5" />
                        {r.published ? "Unpublish" : "Publish"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </AppPage>
  );
}
