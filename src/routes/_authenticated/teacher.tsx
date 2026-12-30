import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Award,
  BookOpen,
  ClipboardCheck,
  FileText,
  Image as ImageIcon,
  Link2,
  PenLine,
  Upload,
  Users,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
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

import { AppError, AssignmentList, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { GRADES } from "@/lib/auth-schemas";
import { dashboardSummaryQuery, myAssignmentsQuery, myClassesQuery } from "@/lib/learning-queries";
import { CBC_SUBJECTS, dynamicDb } from "@/lib/platform-queries";
import {
  normalizeSafeResourceUrl,
  removeUploadedResourceFile,
  uploadResourceFile,
  validateResourceFile,
} from "@/lib/resource-upload";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/teacher")({
  staticData: { sitemap: false },
  head: () => appHead("Teacher Dashboard", "Manage CBC classes, submissions, uploads, and class performance."),
  errorComponent: () => <AppError message="We could not load the teacher dashboard." />,
  component: TeacherDashboard,
});

function TeacherDashboard() {
  const { userId, previewMode } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const configured = !previewMode && isSupabaseConfigured();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured });
  const { data: summary } = useQuery({ ...dashboardSummaryQuery(), enabled: configured });
  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });
  const { data: assignments = [] } = useQuery({ ...myAssignmentsQuery(), enabled: configured });

  const [uploadMode, setUploadMode] = useState<"pdf" | "image" | "link" | "video">("pdf");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [grade, setGrade] = useState<string>("10");
  const [strand, setStrand] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [chartFilter, setChartFilter] = useState<string>("All");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayName = (profile?.full_name ?? "").trim() || "Educator";
  const pendingSubmissions = assignments.filter((a) => (a.to_mark_count ?? 0) > 0);
  const totalGraded = assignments.reduce(
    (acc, a) => acc + Math.max(0, (a.submission_count ?? 0) - (a.to_mark_count ?? 0)),
    0,
  );
  const totalSubmitted = assignments.reduce((acc, a) => acc + (a.submission_count ?? 0), 0);
  const masteryRate = totalSubmitted > 0 ? Math.round((totalGraded / totalSubmitted) * 100) : 0;

  const chartData = classes
    .filter((c) => chartFilter === "All" || c.subject === chartFilter)
    .map((c) => {
      const classAssignments = assignments.filter((a) => a.class_id === c.id);
      const submitted = classAssignments.reduce((s, a) => s + (a.submission_count ?? 0), 0);
      const pending = classAssignments.reduce((s, a) => s + (a.to_mark_count ?? 0), 0);
      return {
        name: c.name.length > 18 ? `${c.name.slice(0, 18)}…` : c.name,
        submitted,
        graded: Math.max(0, submitted - pending),
      };
    });

  async function onUploadSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a resource title.");
      return;
    }

    let externalUrl: string | null = null;
    if (uploadMode === "link") {
      const checked = normalizeSafeResourceUrl(linkUrl);
      if (!checked.ok) {
        toast.error(checked.error);
        return;
      }
      externalUrl = checked.url;
    } else if (file) {
      const check = validateResourceFile(file, uploadMode);
      if (!check.ok) {
        toast.error(check.error);
        return;
      }
    } else {
      toast.error(`Please select a ${uploadMode === "image" ? "image" : uploadMode === "video" ? "video" : "PDF or document"} file.`);
      return;
    }

    if (!configured) {
      toast.info("Connect Supabase to upload PDFs, images, links, and videos to backend storage.");
      return;
    }

    setBusy(true);
    let filePath: string | null = null;
    try {
      let fileName: string | null = null;
      let fileSizeBytes: number | null = null;
      let mimeType: string | null = null;

      if (file) {
        const uploaded = await uploadResourceFile(userId, file);
        filePath = uploaded.filePath;
        fileName = uploaded.fileName;
        fileSizeBytes = uploaded.fileSizeBytes;
        mimeType = uploaded.mimeType;
      }

      const { error } = await dynamicDb().from("learning_resources").insert({
        uploader_id: userId,
        title: title.trim(),
        resource_type: uploadMode,
        grade: Number(grade),
        subject,
        strand: strand.trim() || null,
        file_path: filePath,
        file_name: fileName,
        file_size_bytes: fileSizeBytes,
        mime_type: mimeType,
        external_url: externalUrl,
        status: "pending",
      });
      if (error) {
        if (filePath) {
          try {
            await removeUploadedResourceFile(userId, filePath);
          } catch (cleanupError) {
            console.error("[Resource upload] Could not clean up rejected file:", cleanupError);
          }
        }
        const detail = error.message || "Database rejected the resource row.";
        toast.error(
          detail.toLowerCase().includes("row-level security")
            ? `Resource row rejected by RLS: ${detail}. Verify the resource INSERT policy is applied.`
            : `Could not submit resource: ${detail}`,
        );
        return;
      }
      setTitle("");
      setStrand("");
      setFile(null);
      setLinkUrl("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      await queryClient.invalidateQueries({ queryKey: ["learning-resources"] });
      toast.success("Resource submitted for admin approval.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  const subjectsInClasses = ["All", ...Array.from(new Set(classes.map((c) => c.subject)))];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-5">
        {/* Top Row: Welcome Banner + 4 KPI Cards */}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_repeat(4,minmax(0,1fr))]">
          <section className="bg-gradient-welcome flex flex-col justify-between rounded-2xl border border-accent-strong/45 p-5 shadow-glow">
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight sm:text-2xl">
                Welcome back, {displayName}
              </h1>
              <p className="mt-1.5 text-xs text-foreground/80">
                CBC Curriculum · Grades 6–12 Teaching Workspace
              </p>
            </div>
            <div className="mt-4">
              <Button asChild size="sm" className="rounded-xl bg-white/15 hover:bg-white/25">
                <Link to="/classes">
                  Create Lesson Plan <ArrowRight className="ml-1 size-4" aria-hidden />
                </Link>
              </Button>
            </div>
          </section>

          <StatCard
            label="Total Students"
            value={summary?.students ?? 0}
            sublabel={`${summary?.classes_teaching ?? 0} active classes`}
            icon={Users}
            tone="blue"
          />
          <StatCard
            label="Pending Submissions"
            value={summary?.to_mark ?? 0}
            sublabel="Awaiting grading"
            icon={PenLine}
            tone="purple"
          />
          <StatCard
            label="Published Lessons"
            value={classes.length}
            sublabel="Active classes"
            icon={BookOpen}
            tone="cyan"
          />
          <StatCard
            label="Grading Progress"
            value={`${masteryRate}%`}
            sublabel="Submitted work graded"
            icon={Award}
            tone="emerald"
          />
        </div>

        {/* Main 2-Column Grid */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <Panel
            title="Student Submissions & Grading"
            subtitle="Review and grade pending learner work using CBC levels (EE, ME, AE, BE)"
            action={
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link to="/assignments">View All ({assignments.length})</Link>
              </Button>
            }
          >
            {assignments.length === 0 ? (
              <EmptyState icon={ClipboardCheck} title="No student submissions yet">
                Create a class and post an assignment so learners can submit work here for review.
              </EmptyState>
            ) : (
              <AssignmentList
                items={(pendingSubmissions.length > 0 ? pendingSubmissions : assignments).slice(0, 6)}
              />
            )}
          </Panel>

          <Panel title="Resource Upload & Video Management">
            <div className="mb-4 grid grid-cols-4 gap-1 rounded-xl bg-background/60 p-1">
              {(
                [
                  { id: "pdf", label: "PDF" },
                  { id: "image", label: "Image" },
                  { id: "link", label: "Link" },
                  { id: "video", label: "Video" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setUploadMode(tab.id);
                    setFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className={cn(
                    "rounded-lg py-1.5 text-xs font-semibold transition-colors",
                    uploadMode === tab.id
                      ? "bg-gradient-brand text-white"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <form onSubmit={(e) => void onUploadSubmit(e)} className="grid gap-3">
              {uploadMode === "link" ? (
                <div className="grid gap-1.5">
                  <div className="relative">
                    <Link2
                      className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <Input
                      type="url"
                      inputMode="url"
                      value={linkUrl}
                      onChange={(e) => setLinkUrl(e.target.value)}
                      placeholder="https://example.com/lesson-resource"
                      aria-label="Resource URL"
                      className="rounded-xl bg-background/60 pl-9"
                    />
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    Supports safe http:// or https:// links (YouTube, Drive, KICD, articles).
                  </span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="grid justify-items-center gap-1.5 rounded-xl border border-dashed border-accent-strong/50 bg-primary/5 px-4 py-6 text-center transition-colors hover:border-accent-strong hover:bg-primary/10"
                  >
                    {uploadMode === "image" ? (
                      <ImageIcon className="size-7 text-lilac" aria-hidden />
                    ) : (
                      <Upload className="size-7 text-lilac" aria-hidden />
                    )}
                    <span className="text-sm font-medium">
                      {file ? file.name : "Select file or click to browse"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {uploadMode === "video"
                        ? "MP4, WebM, MOV (max 100 MB)"
                        : uploadMode === "image"
                          ? "PNG, JPG, WebP, GIF (max 25 MB)"
                          : "PDF, DOC, DOCX (max 50 MB)"}
                    </span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept={
                      uploadMode === "video"
                        ? "video/*"
                        : uploadMode === "image"
                          ? "image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif"
                          : ".pdf,.doc,.docx,application/pdf"
                    }
                    onChange={(e) => {
                      const picked = e.target.files?.[0] ?? null;
                      if (picked) {
                        const check = validateResourceFile(picked, uploadMode);
                        if (!check.ok) {
                          toast.error(check.error);
                          e.target.value = "";
                          return;
                        }
                      }
                      setFile(picked);
                    }}
                  />
                </>
              )}

              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title (e.g. Force & Motion Lecture)"
                aria-label="Resource title"
                className="rounded-xl bg-background/60"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger aria-label="Subject" className="rounded-xl bg-background/60">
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
                <Select value={grade} onValueChange={setGrade}>
                  <SelectTrigger aria-label="Grade" className="rounded-xl bg-background/60">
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
              </div>
              <Input
                value={strand}
                onChange={(e) => setStrand(e.target.value)}
                placeholder="Curriculum strand (optional)"
                aria-label="Curriculum strand"
                className="rounded-xl bg-background/60"
              />
              <Button type="submit" disabled={busy} className="rounded-xl bg-gradient-brand shadow-glow">
                {busy
                  ? "Submitting…"
                  : uploadMode === "video"
                    ? "Submit Video Lesson"
                    : uploadMode === "image"
                      ? "Submit Image"
                      : uploadMode === "link"
                        ? "Submit Link"
                        : "Upload Resource"}
              </Button>
            </form>
          </Panel>
        </div>

        {/* Bottom Analytics Chart */}
        <Panel
          title="Class Performance & Analytics"
          subtitle="Submitted vs graded work across your active classes"
          action={
            <div className="flex flex-wrap gap-1.5">
              {subjectsInClasses.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setChartFilter(s)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                    chartFilter === s
                      ? "bg-primary/30 text-foreground"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          }
        >
          {chartData.length === 0 ? (
            <EmptyState icon={FileText} title="No class analytics data yet">
              Performance bars will populate automatically once you create classes and receive learner submissions.
            </EmptyState>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} barGap={6}>
                  <defs>
                    <linearGradient id="teacherBarPurple" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#A855F7" />
                      <stop offset="100%" stopColor="#6D28D9" />
                    </linearGradient>
                    <linearGradient id="teacherBarCyan" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#22D3EE" />
                      <stop offset="100%" stopColor="#2563EB" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "#A1A1AA", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#A1A1AA", fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#110E26",
                      border: "1px solid rgba(168,85,247,0.35)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="submitted" name="Submitted" fill="url(#teacherBarPurple)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="graded" name="Graded" fill="url(#teacherBarCyan)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
