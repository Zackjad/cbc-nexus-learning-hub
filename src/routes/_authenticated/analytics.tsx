import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, Download, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppPage, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  attendanceRecordsQuery,
  computeAttendancePercentage,
  examAttemptsQuery,
  examsQuery,
  studentResultsQuery,
} from "@/lib/academic-queries";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { adminOverviewQuery } from "@/lib/admin-queries";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import { myAssignmentsQuery } from "@/lib/learning-queries";
import { getAdminManualPaymentData } from "@/lib/manual-mpesa.functions";
import { CBC_SUBJECTS, formatKsh } from "@/lib/platform-queries";
import { downloadCsv, printReportPdf } from "@/lib/report-export";

export const Route = createFileRoute("/_authenticated/analytics")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Advanced Analytics & Reports",
      "Real database-backed academic progress, attendance trends, exam performance, and CSV/PDF reports.",
    ),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured && Boolean(userId) });
  const { data: isAdmin = false } = useQuery({ ...isAdminQuery(userId), enabled: configured && Boolean(userId) });
  const { data: overview } = useQuery({ ...adminOverviewQuery(), enabled: configured && isAdmin });
  const { data: results = [] } = useQuery(studentResultsQuery());
  const { data: attendance = [] } = useQuery(attendanceRecordsQuery());
  const { data: assignments = [] } = useQuery({ ...myAssignmentsQuery(), enabled: configured });
  const { data: exams = [] } = useQuery(examsQuery());
  const { data: attempts = [] } = useQuery(examAttemptsQuery());
  const { data: manualPayments } = useQuery({
    queryKey: ["manual-mpesa", "admin"],
    queryFn: getAdminManualPaymentData,
    enabled: configured && isAdmin,
    retry: false,
  });

  const [gradeFilter, setGradeFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      if (!isAdmin && profile?.account_type === "student" && (!r.published || (userId && r.student_id !== userId))) {
        return false;
      }
      if (gradeFilter !== "all" && String(r.grade) !== gradeFilter) return false;
      if (subjectFilter !== "all" && r.subject !== subjectFilter) return false;
      return true;
    });
  }, [results, isAdmin, profile, userId, gradeFilter, subjectFilter]);

  const subjectPerf = useMemo(() => {
    const map = new Map<string, { subject: string; sum: number; count: number }>();
    for (const r of filteredResults) {
      const pct = (Number(r.score) / Math.max(1, Number(r.max_score))) * 100;
      const cur = map.get(r.subject) ?? { subject: r.subject, sum: 0, count: 0 };
      cur.sum += pct;
      cur.count += 1;
      map.set(r.subject, cur);
    }
    return [...map.values()].map((i) => ({
      subject: i.subject,
      average: Math.round((i.sum / i.count) * 10) / 10,
    }));
  }, [filteredResults]);

  const avgScore = useMemo(() => {
    if (filteredResults.length === 0) return null;
    const sum = filteredResults.reduce((acc, r) => acc + (Number(r.score) / Math.max(1, Number(r.max_score))) * 100, 0);
    return Math.round((sum / filteredResults.length) * 10) / 10;
  }, [filteredResults]);

  const attendancePct = computeAttendancePercentage(attendance);
  const completedAssignments = assignments.filter((a) => a.submitted || (a.submission_count ?? 0) > 0).length;
  const assignmentRate =
    assignments.length > 0 ? Math.round((completedAssignments / assignments.length) * 100) : null;
  const verifiedRevenue = (manualPayments?.payments ?? [])
    .filter((payment) => payment.status === "approved")
    .reduce(
      (sum, payment) => sum + Number(payment.verified_amount_ksh ?? payment.amount_ksh),
      0,
    );

  function exportCsv() {
    downloadCsv(
      "cbc-nexus-analytics-report.csv",
      ["Subject", "Average %", "Grade Filter", "Subject Filter"],
      subjectPerf.map((row) => [row.subject, row.average, gradeFilter, subjectFilter]),
    );
  }

  function exportPdf() {
    printReportPdf({
      title: isAdmin
        ? "Platform Analytics Report"
        : profile?.account_type === "teacher"
          ? "Class & Subject Analytics Report"
          : "Personal Academic Analytics Report",
      subtitle: `Filters — Grade: ${gradeFilter}, Subject: ${subjectFilter}`,
      summary: [
        { label: "Average Performance", value: avgScore == null ? "—" : `${avgScore}%` },
        { label: "Attendance Rate", value: attendancePct == null ? "—" : `${attendancePct}%` },
        { label: "Assignment Completion", value: assignmentRate == null ? "—" : `${assignmentRate}%` },
        { label: "Exam Attempts", value: String(attempts.length) },
      ],
      headers: ["Subject", "Average Performance (%)"],
      rows: subjectPerf.map((s) => [s.subject, `${s.average}%`]),
    });
  }

  return (
    <AppPage
      title="Advanced Analytics & Reports"
      intro="Live analytics calculated strictly from database records—with role-based visibility and CSV/PDF export."
      action={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="mr-1.5 size-4" /> CSV
          </Button>
          <Button variant="hero" size="sm" onClick={exportPdf}>
            <FileText className="mr-1.5 size-4" /> Print / PDF
          </Button>
        </div>
      }
    >
      <div className="flex flex-wrap gap-2">
        <Select value={gradeFilter} onValueChange={setGradeFilter}>
          <SelectTrigger className="w-36 bg-background/60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Grades</SelectItem>
            {GRADES.map((g) => (
              <SelectItem key={g} value={String(g)}>
                Grade {g}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={subjectFilter} onValueChange={setSubjectFilter}>
          <SelectTrigger className="w-44 bg-background/60">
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
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Average Performance"
          value={avgScore == null ? "—" : `${avgScore}%`}
          tone="blue"
          icon={BarChart3}
        />
        <StatCard
          label="Attendance Rate"
          value={attendancePct == null ? "—" : `${attendancePct}%`}
          tone="emerald"
        />
        <StatCard
          label="Assignment Completion"
          value={assignmentRate == null ? "—" : `${assignmentRate}%`}
          sublabel={`${completedAssignments} / ${assignments.length} tracked`}
          tone="purple"
        />
        <StatCard
          label="Exam Participation"
          value={attempts.length}
          sublabel={`${exams.length} examinations`}
          tone="amber"
        />
      </div>

      {isAdmin ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Registered Students" value={overview?.students ?? 0} tone="blue" />
          <StatCard label="Registered Teachers" value={overview?.teachers ?? 0} tone="purple" />
          <StatCard label="Total Classes" value={overview?.classes ?? 0} tone="cyan" />
          <StatCard label="Verified M-Pesa Revenue" value={formatKsh(verifiedRevenue)} tone="emerald" />
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Subject Performance Comparison" subtitle="Computed from recorded assessment results.">
          {subjectPerf.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No result data yet"
              description="Subject averages appear automatically once assessments and exams are graded and published."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectPerf}>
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

        <Panel title="Growth & Activity Trend" subtitle="Verified sign-ups from Supabase overview.">
          {!overview?.signups || overview.signups.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No trend series available"
              description="Trend charts populate automatically from live database activity—no placeholder series are rendered."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overview.signups}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                  <XAxis dataKey="day" tick={{ fill: "#A1A1AA", fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fill: "#A1A1AA", fontSize: 12 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#0F172A", borderColor: "#334155" }} />
                  <Area type="monotone" dataKey="count" name="Signups" stroke="#22D3EE" fill="rgba(34,211,238,0.2)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </AppPage>
  );
}
