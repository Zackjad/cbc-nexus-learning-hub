import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Megaphone,
  PlayCircle,
  Plus,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { toast } from "sonner";

import { NexusAiWidget } from "@/components/app/NexusAiWidget";
import { AppError, EmptyState, Panel, WelcomeRocketGraphic } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import { profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { dashboardSummaryQuery, myAssignmentsQuery, myClassesQuery } from "@/lib/learning-queries";
import {
  announcementsQuery,
  CBC_SUBJECTS,
  dynamicDb,
  timetableQuery,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  staticData: { sitemap: false },
  head: () => appHead("Student Dashboard", "Your CBC NEXUS learning overview, timetable, and AI tutor."),
  errorComponent: () => <AppError message="We could not load your dashboard." />,
  notFoundComponent: () => <AppError message="We could not load your dashboard." />,
  component: StudentDashboard,
});

function StudentDashboard() {
  const { userId, previewMode } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const configured = !previewMode && isSupabaseConfigured();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured });
  const { data: summary } = useQuery({ ...dashboardSummaryQuery(), enabled: configured });
  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });
  const { data: assignments = [] } = useQuery({ ...myAssignmentsQuery(), enabled: configured });
  const { data: timetable = [] } = useQuery({ ...timetableQuery(userId), enabled: configured });
  const { data: announcements = [] } = useQuery({ ...announcementsQuery(), enabled: configured });

  const [slotOpen, setSlotOpen] = useState(false);
  const [slotSubject, setSlotSubject] = useState<string>("Mathematics");
  const [slotTopic, setSlotTopic] = useState("");
  const [slotTime, setSlotTime] = useState("08:30");
  const [slotType, setSlotType] = useState<"study" | "video" | "assessment">("study");

  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0] || "Learner";
  const grade = profile?.grade ?? 10;

  const totalAssignments = assignments.length;
  const completedCount = summary?.marked ?? 0;
  const masteryPct =
    totalAssignments > 0 ? Math.round((completedCount / totalAssignments) * 100) : 0;

  const ringData = [
    { name: "Completed", value: masteryPct > 0 ? masteryPct : 0 },
    { name: "Remaining", value: masteryPct > 0 ? 100 - masteryPct : 100 },
  ];

  const recentMarked = assignments.filter((a) => a.my_level != null).slice(0, 3);
  const studentAnnouncements = announcements
    .filter((a) => a.audience === "all" || a.audience === "students")
    .slice(0, 1);

  async function addTimetableSlot(event: FormEvent) {
    event.preventDefault();
    if (!slotTopic.trim()) return;
    if (!configured) {
      toast.info("Connect Supabase to save study timetable entries to your account.");
      return;
    }
    const { error } = await dynamicDb().from("study_timetable").insert({
      user_id: userId,
      subject: slotSubject,
      topic: slotTopic.trim(),
      start_time: slotTime,
      day_of_week: new Date().getDay(),
      session_type: slotType,
    });
    if (error) {
      toast.error("Could not save timetable entry.");
      return;
    }
    setSlotTopic("");
    setSlotOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["study-timetable", userId] });
    toast.success("Study session added.");
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22.5rem] lg:items-start">
        <div className="grid min-w-0 gap-5">
          {studentAnnouncements.map((a) => (
            <div
              key={a.id}
              className="flex items-start gap-3 rounded-2xl border border-cyan-accent/35 bg-cyan-accent/10 px-4 py-3 text-sm"
            >
              <Megaphone className="mt-0.5 size-4 shrink-0 text-cyan-accent" aria-hidden />
              <div className="min-w-0">
                <p className="font-semibold">{a.title}</p>
                <p className="text-xs text-muted-foreground">{a.body}</p>
              </div>
            </div>
          ))}

          {/* Top Row: Welcome Banner + Progress & Analytics Ring */}
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <section className="bg-gradient-welcome relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-accent-strong/45 p-6 shadow-glow sm:flex-row sm:items-center">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Welcome back, {firstName}
                </h1>
                <p className="mt-2 max-w-md text-sm text-foreground/80">
                  {classes.length > 0
                    ? `Active in ${classes.length} ${classes.length === 1 ? "class" : "classes"} · Grade ${grade} CBC Curriculum.`
                    : `Grade ${grade} CBC Curriculum · Join a class or explore the Digital Library to begin.`}
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Button asChild className="rounded-xl bg-gradient-brand px-5 shadow-glow">
                    <Link to="/classes">
                      {classes.length > 0 ? "Continue Learning" : "Browse Classes"}{" "}
                      <ArrowRight className="ml-1 size-4" aria-hidden />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="rounded-xl border-white/20 bg-white/5 hover:bg-white/10"
                  >
                    <Link to="/library">Digital Library</Link>
                  </Button>
                </div>
              </div>
              <WelcomeRocketGraphic />
            </section>

            <Panel title="Progress & Analytics" className="flex flex-col justify-between">
              <div className="flex items-center gap-5">
                <div className="relative size-28 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <defs>
                        <linearGradient id="progressRingGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#A855F7" />
                          <stop offset="100%" stopColor="#22D3EE" />
                        </linearGradient>
                      </defs>
                      <Pie
                        data={ringData}
                        dataKey="value"
                        innerRadius={38}
                        outerRadius={50}
                        startAngle={90}
                        endAngle={-270}
                        stroke="none"
                      >
                        <Cell fill="url(#progressRingGrad)" />
                        <Cell fill="rgba(255,255,255,0.08)" />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                    <div>
                      <p className="font-display text-lg font-bold tabular-nums leading-none">
                        {masteryPct}%
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">Completed</p>
                    </div>
                  </div>
                </div>

                <dl className="grid flex-1 gap-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Classes joined</dt>
                    <dd className="font-semibold tabular-nums">{summary?.classes_joined ?? 0}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Tasks to do</dt>
                    <dd className="font-semibold tabular-nums">{summary?.todo ?? 0}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Marked work</dt>
                    <dd className="font-semibold tabular-nums">{summary?.marked ?? 0}</dd>
                  </div>
                </dl>
              </div>
            </Panel>
          </div>

          {/* Study Timetable */}
          <Panel
            title="Today's Study Timetable"
            subtitle="Plan your CBC learning blocks by subject and topic"
            action={
              <Dialog open={slotOpen} onOpenChange={setSlotOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="rounded-xl">
                    <Plus className="mr-1 size-4" /> Add Session
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-panel">
                  <DialogHeader>
                    <DialogTitle>Add Study Session</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={(e) => void addTimetableSlot(e)} className="grid gap-4">
                    <div className="grid gap-1.5">
                      <Label htmlFor="slot-subject">Subject</Label>
                      <Select value={slotSubject} onValueChange={setSlotSubject}>
                        <SelectTrigger id="slot-subject">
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
                    <div className="grid gap-1.5">
                      <Label htmlFor="slot-topic">Topic / Strand</Label>
                      <Input
                        id="slot-topic"
                        value={slotTopic}
                        onChange={(e) => setSlotTopic(e.target.value)}
                        placeholder="e.g. Force & Motion"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="grid gap-1.5">
                        <Label htmlFor="slot-time">Time</Label>
                        <Input
                          id="slot-time"
                          type="time"
                          value={slotTime}
                          onChange={(e) => setSlotTime(e.target.value)}
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <Label htmlFor="slot-type">Type</Label>
                        <Select
                          value={slotType}
                          onValueChange={(v) => setSlotType(v as "study" | "video" | "assessment")}
                        >
                          <SelectTrigger id="slot-type">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="study">Self Study</SelectItem>
                            <SelectItem value="video">Video Lesson</SelectItem>
                            <SelectItem value="assessment">Assessment</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <Button type="submit" className="rounded-xl bg-gradient-brand">
                      Save Session
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            }
          >
            {timetable.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No study sessions scheduled yet">
                Add your first study block to organize today’s CBC revision schedule.
              </EmptyState>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {timetable.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-muted-foreground tabular-nums">
                        {slot.start_time}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold">{slot.subject}</p>
                      <p className="truncate text-xs text-muted-foreground">{slot.topic}</p>
                    </div>
                    <Button
                      asChild
                      size="sm"
                      className={
                        slot.session_type === "video"
                          ? "shrink-0 rounded-lg bg-cyan-accent/20 text-cyan-accent hover:bg-cyan-accent/30"
                          : "shrink-0 rounded-lg bg-primary/25 text-lilac hover:bg-primary/35"
                      }
                    >
                      <Link to={slot.session_type === "video" ? "/library" : "/assessments"}>
                        {slot.session_type === "video" ? "Join Video" : "Start Study"}
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          {/* Quick Access & Features */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Link
              to="/classes"
              className="group flex items-start gap-4 rounded-2xl border border-border bg-card/90 p-5 transition-colors hover:border-electric-blue/60"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-electric-blue/20 text-electric-blue">
                <BookOpen className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold group-hover:text-foreground">
                  Interactive Learning Hub
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Explore your classes, lessons, and CBC strands
                </p>
              </div>
            </Link>

            <Link
              to="/library"
              className="group flex items-start gap-4 rounded-2xl border border-border bg-card/90 p-5 transition-colors hover:border-cyan-accent/60"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-cyan-accent/20 text-cyan-accent">
                <PlayCircle className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold group-hover:text-foreground">
                  Video Lessons & Library
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Watch approved lectures and download notes
                </p>
              </div>
            </Link>

            <Link
              to="/assessments"
              className="group flex items-start gap-4 rounded-2xl border border-border bg-card/90 p-5 transition-colors hover:border-emerald-accent/60"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-accent/20 text-emerald-accent">
                <ClipboardCheck className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold group-hover:text-foreground">
                  Recent Quiz Results
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {recentMarked.length > 0
                    ? recentMarked.map((r) => `${r.title}: ${r.my_level}`).join(" · ")
                    : "No graded assessments yet"}
                </p>
              </div>
            </Link>

            <Link
              to="/careers"
              className="group flex items-start gap-4 rounded-2xl border border-border bg-card/90 p-5 transition-colors hover:border-accent-strong/60"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/25 text-lilac">
                <Compass className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold group-hover:text-foreground">
                  Career & Pathway Guidance
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Explore STEM, Social Sciences, Arts & Sports
                </p>
              </div>
            </Link>
          </div>
        </div>

        {/* Right sticky column: Live NEXUS AI Study Assistant */}
        <NexusAiWidget grade={grade} subject="CBC Studies" />
      </div>
    </div>
  );
}
