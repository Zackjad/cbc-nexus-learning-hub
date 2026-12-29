import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, CheckCircle2, Circle, Clock, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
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
  academicEventsQuery,
  examsQuery,
  formatCountdown,
  plannerTasksQuery,
  type PlannerTask,
} from "@/lib/academic-queries";
import { appHead } from "@/lib/app-head";
import { myAssignmentsQuery } from "@/lib/learning-queries";
import { CBC_SUBJECTS } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/planner")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Personal Academic Planner",
      "Organize daily and weekly study tasks, revision schedules, and track live countdowns to exams and assignments.",
    ),
  component: PlannerPage,
});

function PlannerPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: tasks = [] } = useQuery(plannerTasksQuery(userId));
  const { data: assignments = [] } = useQuery({ ...myAssignmentsQuery(), enabled: configured });
  const { data: exams = [] } = useQuery(examsQuery());
  const { data: events = [] } = useQuery(academicEventsQuery());

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [taskType, setTaskType] = useState<PlannerTask["task_type"]>("study");
  const [priority, setPriority] = useState<PlannerTask["priority"]>("medium");
  const [dueAt, setDueAt] = useState("");
  const [duration, setDuration] = useState("45");

  const addTask = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) throw new Error("Connect Supabase to save personal study tasks.");
      const { error } = await academicDb().from("planner_tasks").insert({
        user_id: userId,
        title: title.trim(),
        subject,
        task_type: taskType,
        priority,
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
        duration_minutes: Math.max(5, Number(duration) || 45),
        completed: false,
      });
      if (error) throw new Error(error.message ?? "Could not add task.");
    },
    onSuccess: async () => {
      setTitle("");
      setDueAt("");
      await queryClient.invalidateQueries({ queryKey: ["planner-tasks", userId] });
      toast.success("Study task added");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleTask = useMutation({
    mutationFn: async (t: PlannerTask) => {
      const next = !t.completed;
      const { error } = await academicDb()
        .from("planner_tasks")
        .update({ completed: next, completed_at: next ? new Date().toISOString() : null })
        .eq("id", t.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["planner-tasks", userId] });
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await academicDb().from("planner_tasks").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["planner-tasks", userId] });
      toast.success("Task removed");
    },
  });

  const deadlines = useMemo(() => {
    const items: { id: string; label: string; kind: string; date: string; to: string }[] = [];
    for (const a of assignments) {
      if (a.due_at && !a.submitted) {
        items.push({ id: `a-${a.id}`, label: a.title, kind: "Assignment", date: a.due_at, to: "/assignments" });
      }
    }
    for (const e of exams) {
      if (e.starts_at) {
        items.push({ id: `e-${e.id}`, label: e.title, kind: "Exam", date: e.starts_at, to: "/exams" });
      }
    }
    for (const ev of events) {
      if (new Date(ev.start_at).getTime() >= Date.now()) {
        items.push({ id: `ev-${ev.id}`, label: ev.title, kind: ev.event_type, date: ev.start_at, to: "/timetable" });
      }
    }
    return items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).slice(0, 10);
  }, [assignments, exams, events]);

  const completed = tasks.filter((t) => t.completed).length;
  const pending = tasks.length - completed;
  const studyMinutes = tasks.filter((t) => !t.completed).reduce((s, t) => s + Number(t.duration_minutes || 0), 0);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Task title is required.");
      return;
    }
    addTask.mutate();
  }

  return (
    <AppPage
      title="Personal Academic Planner"
      intro="Plan your study and revision sessions with live countdowns synced to assignments, exams, and your timetable."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/timetable">
            <CalendarClock className="mr-1.5 size-4" /> Official Timetable
          </Link>
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending Tasks" value={pending} tone="amber" />
        <StatCard label="Completed Tasks" value={completed} tone="emerald" />
        <StatCard label="Planned Study Time" value={`${studyMinutes}m`} tone="blue" />
        <StatCard label="Upcoming Deadlines" value={deadlines.length} tone="purple" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-5">
          <Panel title="Add Study or Revision Task">
            <form onSubmit={onSubmit} className="grid gap-3">
              <Input
                placeholder="e.g. Revise Photosynthesis equations & draw diagram"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="bg-background/60"
              />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                <Select value={taskType} onValueChange={(v) => setTaskType(v as PlannerTask["task_type"])}>
                  <SelectTrigger className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="study">Study</SelectItem>
                    <SelectItem value="revision">Revision</SelectItem>
                    <SelectItem value="task">Personal Task</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={priority} onValueChange={(v) => setPriority(v as PlannerTask["priority"])}>
                  <SelectTrigger className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High Priority</SelectItem>
                    <SelectItem value="medium">Medium Priority</SelectItem>
                    <SelectItem value="low">Low Priority</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="number"
                  min={5}
                  placeholder="Mins"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="bg-background/60 tabular-nums"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="grid gap-1">
                  <Label htmlFor="pl-due" className="text-xs text-muted-foreground">
                    Deadline (optional)
                  </Label>
                  <Input
                    id="pl-due"
                    type="datetime-local"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                    className="bg-background/60"
                  />
                </div>
                <Button type="submit" variant="hero" disabled={!configured || addTask.isPending} className="mt-5">
                  <Plus className="mr-1.5 size-4" /> Add Task
                </Button>
              </div>
            </form>
          </Panel>

          <Panel title={`My Study Tasks (${tasks.length})`}>
            {tasks.length === 0 ? (
              <EmptyState
                icon={CalendarClock}
                title="No personal study tasks yet"
                description="Add revision goals above to organize your daily and weekly study schedule."
              />
            ) : (
              <div className="grid gap-2.5">
                {tasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTask.mutate(t)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      {t.completed ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-accent" />
                      ) : (
                        <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="min-w-0">
                        <span className={t.completed ? "block truncate text-muted-foreground line-through" : "block truncate font-medium"}>
                          {t.title}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{t.subject}</span>
                          <span>· {t.duration_minutes}m</span>
                          {t.due_at ? <span>· {formatCountdown(t.due_at)}</span> : null}
                        </span>
                      </span>
                    </button>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {t.priority}
                      </Badge>
                      <Button size="icon" variant="ghost" onClick={() => deleteTask.mutate(t.id)}>
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Synced Deadlines & Countdowns" subtitle="Pulled directly from your assignments, exams, and timetable.">
          {deadlines.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No upcoming academic deadlines"
              description="Assignments, scheduled exams, and upcoming timetable lessons sync here automatically."
            />
          ) : (
            <div className="grid gap-2.5">
              {deadlines.map((d) => (
                <Link
                  key={d.id}
                  to={d.to}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm transition hover:border-primary/40"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{d.label}</p>
                    <p className="text-xs capitalize text-muted-foreground">
                      {d.kind} · {new Date(d.date).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 tabular-nums">
                    {formatCountdown(d.date)}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </AppPage>
  );
}
