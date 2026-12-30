import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ClipboardCheck, Download, FileText, Save } from "lucide-react";
import { useMemo, useState } from "react";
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
  attendanceRecordsQuery,
  attendanceSessionsQuery,
  computeAttendancePercentage,
  type AttendanceRecord,
} from "@/lib/academic-queries";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { myClassesQuery, rosterQuery } from "@/lib/learning-queries";
import { CBC_SUBJECTS } from "@/lib/platform-queries";
import { downloadCsv, printReportPdf } from "@/lib/report-export";

export const Route = createFileRoute("/_authenticated/attendance")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Attendance Management",
      "Record Present/Absent/Late status, audit corrections, view trends, and export CSV/PDF attendance reports.",
    ),
  component: AttendancePage,
});

function AttendancePage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured && Boolean(userId) });
  const { data: isAdmin = false } = useQuery({ ...isAdminQuery(userId), enabled: configured && Boolean(userId) });
  const isStaff = isAdmin || profile?.account_type === "teacher" || !configured;

  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });
  const [selectedClassId, setSelectedClassId] = useState("");
  const activeClassId = selectedClassId || classes[0]?.id || "";
  const [subject, setSubject] = useState<string>("Mathematics");
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [draftStatuses, setDraftStatuses] = useState<Record<string, AttendanceRecord["status"]>>({});
  const [reason, setReason] = useState("");

  const { data: roster = [] } = useQuery({
    ...rosterQuery(activeClassId),
    enabled: configured && isStaff && Boolean(activeClassId),
  });
  const { data: sessions = [] } = useQuery(attendanceSessionsQuery(activeClassId || undefined));
  const { data: records = [] } = useQuery(attendanceRecordsQuery());

  const myRecords = isStaff ? records : records.filter((r) => !userId || r.student_id === userId);
  const overallPct = computeAttendancePercentage(myRecords);
  const presentCount = myRecords.filter((r) => r.status === "present").length;
  const lateCount = myRecords.filter((r) => r.status === "late").length;
  const absentCount = myRecords.filter((r) => r.status === "absent").length;

  const saveAttendance = useMutation({
    mutationFn: async () => {
      if (!configured || !userId || !activeClassId) {
        throw new Error("Connect Supabase and select an assigned class first.");
      }
      const { data: session, error: sErr } = await academicDb()
        .from("attendance_sessions")
        .upsert(
          {
            class_id: activeClassId,
            teacher_id: userId,
            subject,
            session_date: sessionDate,
          },
          { onConflict: "class_id,session_date,subject" },
        )
        .select("id")
        .single();
      if (sErr || !session) throw new Error(sErr?.message ?? "Could not create attendance session.");
      const sid = (session as { id: string }).id;

      const rows = roster.map((stu) => ({
        session_id: sid,
        student_id: stu.student_id,
        status: draftStatuses[stu.student_id] ?? "present",
        updated_by: userId,
        updated_at: new Date().toISOString(),
      }));
      if (rows.length > 0) {
        const { error: rErr } = await academicDb()
          .from("attendance_records")
          .upsert(rows, { onConflict: "session_id,student_id" });
        if (rErr) throw new Error(rErr.message);

        await academicDb().from("attendance_audit").insert(
          rows.map((row) => ({
            actor_id: userId,
            new_status: row.status,
            reason: reason.trim() || "Recorded class roll call",
          })),
        );
      }
    },
    onSuccess: async () => {
      setReason("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["attendance-sessions"] }),
        queryClient.invalidateQueries({ queryKey: ["attendance-records"] }),
      ]);
      toast.success("Attendance saved with audit trail");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const trendData = useMemo(() => {
    const byDate = new Map<string, { date: string; present: number; late: number; absent: number }>();
    for (const s of sessions.slice(0, 12)) {
      const sRecs = records.filter((r) => r.session_id === s.id);
      byDate.set(s.session_date, {
        date: s.session_date.slice(5),
        present: sRecs.filter((r) => r.status === "present").length,
        late: sRecs.filter((r) => r.status === "late").length,
        absent: sRecs.filter((r) => r.status === "absent").length,
      });
    }
    return [...byDate.values()].reverse();
  }, [sessions, records]);

  function exportCsv() {
    downloadCsv(
      `cbc-nexus-attendance-${sessionDate}.csv`,
      ["Record ID", "Session ID", "Student ID", "Status", "Remarks", "Updated"],
      myRecords.map((r) => [r.id, r.session_id, r.student_id, r.status, r.remarks ?? "", r.updated_at]),
    );
  }

  function exportPdf() {
    printReportPdf({
      title: "Attendance Report",
      subtitle: `Generated from ${myRecords.length} valid recorded attendance entries.`,
      summary: [
        { label: "Attendance Rate", value: overallPct == null ? "N/A" : `${overallPct}%` },
        { label: "Present", value: String(presentCount) },
        { label: "Late", value: String(lateCount) },
        { label: "Absent", value: String(absentCount) },
      ],
      headers: ["Student ID", "Status", "Remarks", "Last Updated"],
      rows: myRecords.map((r) => [
        r.student_id.slice(0, 8),
        r.status.toUpperCase(),
        r.remarks ?? "—",
        new Date(r.updated_at).toLocaleString(),
      ]),
    });
  }

  return (
    <AppPage
      title="Attendance Management"
      intro="Digital roll call, audit-tracked corrections, live percentages from recorded sessions, and downloadable reports."
      action={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="mr-1.5 size-4" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportPdf}>
            <FileText className="mr-1.5 size-4" /> Print / PDF
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance Rate"
          value={overallPct == null ? "—" : `${overallPct}%`}
          sublabel="From recorded sessions"
          tone="blue"
          icon={ClipboardCheck}
        />
        <StatCard label="Present" value={presentCount} tone="emerald" />
        <StatCard label="Late" value={lateCount} tone="amber" />
        <StatCard label="Absent" value={absentCount} tone="purple" />
      </div>

      {isStaff ? (
        <Panel title="Record Class Attendance" subtitle="Authorized staff only; every update is appended to attendance_audit.">
          <div className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="grid gap-1">
                <Label>Class</Label>
                <Select value={activeClassId} onValueChange={setSelectedClassId}>
                  <SelectTrigger className="bg-background/60">
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        Grade {c.grade} · {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label>Subject</Label>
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
              <div className="grid gap-1">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={sessionDate}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="bg-background/60"
                />
              </div>
            </div>

            {roster.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title="No learners in selected class"
                description="Select an assigned class with enrolled students to mark Present, Absent, or Late."
              />
            ) : (
              <div className="grid gap-2">
                {roster.map((stu) => {
                  const status = draftStatuses[stu.student_id] ?? "present";
                  return (
                    <div
                      key={stu.student_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-4 py-2.5 text-sm"
                    >
                      <span className="font-medium">{stu.full_name || "Learner"}</span>
                      <div className="flex gap-1.5">
                        {(["present", "late", "absent"] as const).map((opt) => (
                          <Button
                            key={opt}
                            size="sm"
                            variant={status === opt ? "hero" : "outline"}
                            onClick={() =>
                              setDraftStatuses((p) => ({ ...p, [stu.student_id]: opt }))
                            }
                            className="h-7 px-3 text-xs capitalize"
                          >
                            {opt}
                          </Button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <Input
                    placeholder="Audit note / reason for correction (optional)"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="max-w-md bg-background/60"
                  />
                  <Button
                    variant="hero"
                    disabled={!configured || saveAttendance.isPending}
                    onClick={() => saveAttendance.mutate()}
                  >
                    <Save className="mr-1.5 size-4" /> Save Attendance
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Panel>
      ) : null}

      <Panel title="Attendance Trends" subtitle="Calculated from recorded sessions in Supabase.">
        {trendData.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="No recorded attendance sessions yet"
            description="Once teachers record roll calls, daily Present/Late/Absent trends will appear here."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="date" tick={{ fill: "#A1A1AA", fontSize: 12 }} />
                <YAxis tick={{ fill: "#A1A1AA", fontSize: 12 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: "#0F172A", borderColor: "#334155" }} />
                <Bar dataKey="present" name="Present" fill="#10B981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="late" name="Late" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="#F43F5E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <Panel title={`Attendance History (${myRecords.length})`}>
        {myRecords.length === 0 ? (
          <p className="text-sm text-muted-foreground">No attendance history available yet.</p>
        ) : (
          <div className="grid gap-2">
            {myRecords.slice(0, 40).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-4 py-2.5 text-sm"
              >
                <span className="font-mono text-xs text-muted-foreground">
                  {new Date(r.updated_at).toLocaleDateString()} · Student {r.student_id.slice(0, 8)}
                </span>
                <Badge variant="outline" className="capitalize">
                  {r.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppPage>
  );
}
