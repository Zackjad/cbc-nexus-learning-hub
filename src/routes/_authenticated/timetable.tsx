import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Calendar as CalendarIcon, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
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
  academicEventsQuery,
  academicTermsQuery,
  detectScheduleConflicts,
  examsQuery,
  type AcademicEvent,
} from "@/lib/academic-queries";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import { myAssignmentsQuery, myClassesQuery } from "@/lib/learning-queries";
import { CBC_SUBJECTS } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/timetable")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Timetable & Academic Calendar",
      "Daily, weekly, and monthly schedules with conflict detection, exam timetables, and assignment deadlines.",
    ),
  component: TimetablePage,
});

const EVENT_COLORS: Record<AcademicEvent["event_type"], string> = {
  lesson: "border-electric-blue/40 bg-electric-blue/15 text-electric-blue",
  exam: "border-destructive/40 bg-destructive/15 text-destructive",
  assignment: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  event: "border-primary/40 bg-primary/15 text-lilac",
  holiday: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
};

function TimetablePage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured && Boolean(userId) });
  const { data: isAdmin = false } = useQuery({ ...isAdminQuery(userId), enabled: configured && Boolean(userId) });
  const canEdit = isAdmin || profile?.account_type === "teacher" || !configured;

  const { data: events = [] } = useQuery(academicEventsQuery());
  const { data: terms = [] } = useQuery(academicTermsQuery());
  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });
  const { data: assignments = [] } = useQuery({ ...myAssignmentsQuery(), enabled: configured });
  const { data: exams = [] } = useQuery(examsQuery());

  const [view, setView] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<AcademicEvent["event_type"]>("lesson");
  const [classId, setClassId] = useState("all");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [grade, setGrade] = useState("10");
  const [room, setRoom] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");

  // Combine official academic_events + real assignment deadlines + exam dates
  const unifiedEvents = useMemo<AcademicEvent[]>(() => {
    const fromAssignments: AcademicEvent[] = assignments
      .filter((a) => a.due_at)
      .map((a) => {
        const start = new Date(a.due_at!);
        return {
          id: `as-${a.id}`,
          title: `Due: ${a.title}`,
          event_type: "assignment",
          class_id: a.class_id,
          teacher_id: null,
          created_by: "",
          subject: a.class_name,
          grade: null,
          room: null,
          start_at: start.toISOString(),
          end_at: new Date(start.getTime() + 30 * 60_000).toISOString(),
          notes: "Assignment submission deadline",
          created_at: a.created_at,
        };
      });
    const fromExams: AcademicEvent[] = exams
      .filter((e) => e.starts_at)
      .map((e) => {
        const start = new Date(e.starts_at!);
        return {
          id: `ex-${e.id}`,
          title: `Exam: ${e.title}`,
          event_type: "exam",
          class_id: e.class_id,
          teacher_id: e.teacher_id,
          created_by: e.teacher_id,
          subject: e.subject,
          grade: e.grade,
          room: null,
          start_at: start.toISOString(),
          end_at: e.ends_at ?? new Date(start.getTime() + e.duration_minutes * 60_000).toISOString(),
          notes: `${e.duration_minutes} min examination`,
          created_at: e.created_at,
        };
      });
    return [...events, ...fromAssignments, ...fromExams].sort(
      (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime(),
    );
  }, [events, assignments, exams]);

  const conflicts = useMemo(() => {
    if (!startAt || !endAt) return [];
    return detectScheduleConflicts(
      {
        start_at: new Date(startAt).toISOString(),
        end_at: new Date(endAt).toISOString(),
        class_id: classId === "all" ? null : classId,
        teacher_id: userId || null,
        room: room || null,
      },
      events,
    );
  }, [startAt, endAt, classId, userId, room, events]);

  const visibleEvents = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const horizon =
      view === "daily"
        ? startOfToday + 24 * 60 * 60_000
        : view === "weekly"
          ? startOfToday + 7 * 24 * 60 * 60_000
          : startOfToday + 31 * 24 * 60 * 60_000;
    return unifiedEvents.filter((ev) => {
      const t = new Date(ev.start_at).getTime();
      return t >= startOfToday && t <= horizon;
    });
  }, [unifiedEvents, view]);

  const addEvent = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) throw new Error("Connect Supabase to save schedule items.");
      if (new Date(endAt) <= new Date(startAt)) {
        throw new Error("End time must be after start time.");
      }
      const { error } = await academicDb().from("academic_events").insert({
        title: title.trim(),
        event_type: eventType,
        class_id: classId === "all" ? null : classId,
        teacher_id: userId,
        created_by: userId,
        subject,
        grade: Number(grade),
        room: room.trim() || null,
        start_at: new Date(startAt).toISOString(),
        end_at: new Date(endAt).toISOString(),
      });
      if (error) throw new Error(error.message ?? "Could not add schedule entry.");
    },
    onSuccess: async () => {
      setTitle("");
      setRoom("");
      await queryClient.invalidateQueries({ queryKey: ["academic-events"] });
      toast.success("Schedule updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteEvent = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await academicDb().from("academic_events").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["academic-events"] });
      toast.success("Schedule item removed");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startAt || !endAt) {
      toast.error("Title, start time, and end time are required.");
      return;
    }
    if (conflicts.length > 0) {
      toast.error(`Conflict detected with "${conflicts[0]!.title}". Resolve overlap before saving.`);
      return;
    }
    addEvent.mutate();
  }

  const currentTerm = terms.find((t) => t.is_current);

  return (
    <AppPage
      title="Timetable & Academic Calendar"
      intro="View daily, weekly, and monthly lessons, exams, assignment deadlines, and academic term dates."
      action={
        <div className="flex flex-wrap items-center gap-2">
          {currentTerm ? (
            <Badge variant="outline" className="border-primary/40 text-lilac">
              {currentTerm.name} ({currentTerm.academic_year})
            </Badge>
          ) : null}
          {(["daily", "weekly", "monthly"] as const).map((v) => (
            <Button
              key={v}
              size="sm"
              variant={view === v ? "hero" : "outline"}
              onClick={() => setView(v)}
              className="capitalize"
            >
              {v}
            </Button>
          ))}
        </div>
      }
    >
      {canEdit ? (
        <Panel title="Add Timetable Lesson or Academic Event" subtitle="Automatically detects overlapping class, teacher, or room conflicts.">
          <form onSubmit={onSubmit} className="grid gap-3">
            {conflicts.length > 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-amber-accent/40 bg-amber-accent/15 px-3 py-2 text-xs text-amber-200">
                <AlertTriangle className="size-4 shrink-0" />
                <span>
                  Schedule conflict with <strong>{conflicts[0]!.title}</strong> (
                  {new Date(conflicts[0]!.start_at).toLocaleString()}).
                </span>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="grid gap-1 sm:col-span-2">
                <Label htmlFor="ev-title">Title</Label>
                <Input
                  id="ev-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Grade 10 Mathematics — Quadratic Graphs"
                  className="bg-background/60"
                />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="ev-type">Type</Label>
                <Select value={eventType} onValueChange={(v) => setEventType(v as AcademicEvent["event_type"])}>
                  <SelectTrigger id="ev-type" className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lesson">Lesson</SelectItem>
                    <SelectItem value="exam">Examination</SelectItem>
                    <SelectItem value="event">Academic Event</SelectItem>
                    <SelectItem value="holiday">Holiday / Break</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="ev-room">Room / Link (optional)</Label>
                <Input
                  id="ev-room"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Lab 2 / Classroom"
                  className="bg-background/60"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Select value={classId} onValueChange={setClassId}>
                <SelectTrigger className="bg-background/60">
                  <SelectValue placeholder="Class" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Platform-wide</SelectItem>
                  {classes.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      Grade {c.grade} · {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
              <Input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="bg-background/60"
              />
              <Input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="bg-background/60"
              />
            </div>

            <div>
              <Button type="submit" variant="hero" disabled={!configured || addEvent.isPending}>
                <Plus className="mr-1.5 size-4" /> Save to Schedule
              </Button>
            </div>
          </form>
        </Panel>
      ) : null}

      <Panel
        title={`Upcoming ${view.charAt(0).toUpperCase() + view.slice(1)} Schedule (${visibleEvents.length})`}
        subtitle="Combines official timetable entries, exam schedules, and assignment deadlines."
      >
        {visibleEvents.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title={`No items scheduled for this ${view} window`}
            description="Lessons, examinations, academic events, and assignment deadlines will appear here automatically."
          />
        ) : (
          <div className="grid gap-3">
            {visibleEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{ev.title}</span>
                    <Badge variant="outline" className={EVENT_COLORS[ev.event_type]}>
                      {ev.event_type}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(ev.start_at).toLocaleString()} →{" "}
                    {new Date(ev.end_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    {ev.subject ? ` · ${ev.subject}` : ""}
                    {ev.room ? ` · ${ev.room}` : ""}
                  </p>
                </div>
                {canEdit && !ev.id.startsWith("as-") && !ev.id.startsWith("ex-") ? (
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Delete event"
                    onClick={() => deleteEvent.mutate(ev.id)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Panel>
    </AppPage>
  );
}
