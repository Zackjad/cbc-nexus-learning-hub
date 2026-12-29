import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, Clock, Plus, Upload } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppError, AppPage, EmptyState, LevelBadge, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { formatCountdown } from "@/lib/academic-queries";
import { profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import { myAssignmentsQuery, myClassesQuery, type AssignmentRow } from "@/lib/learning-queries";
import { CBC_SUBJECTS } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/assignments/")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Assignments",
      "Create, publish, submit, mark, and track CBC assignments across all lifecycle statuses.",
    ),
  errorComponent: () => <AppError message="We could not load your assignments." />,
  notFoundComponent: () => <AppError message="We could not load your assignments." />,
  component: AssignmentsPage,
});

type WorkflowStatus =
  | "all"
  | "draft"
  | "published"
  | "not_started"
  | "submitted"
  | "late"
  | "under_review"
  | "marked"
  | "returned";

const STATUS_FILTERS: { key: WorkflowStatus; label: string }[] = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "published", label: "Published" },
  { key: "not_started", label: "Not Started" },
  { key: "submitted", label: "Submitted" },
  { key: "late", label: "Late" },
  { key: "under_review", label: "Under Review" },
  { key: "marked", label: "Marked" },
  { key: "returned", label: "Returned" },
];

function deriveStatus(a: AssignmentRow): Exclude<WorkflowStatus, "all"> {
  if (a.is_teacher) {
    if ((a.to_mark_count ?? 0) > 0) return "under_review";
    if ((a.submission_count ?? 0) > 0) return "marked";
    return "published";
  }
  if (a.my_level) return "returned";
  if (a.submitted) return "submitted";
  if (a.due_at && new Date(a.due_at).getTime() < Date.now()) return "late";
  return "not_started";
}

function statusBadgeClass(status: Exclude<WorkflowStatus, "all">): string {
  switch (status) {
    case "returned":
    case "marked":
      return "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent";
    case "submitted":
    case "under_review":
      return "border-electric-blue/40 bg-electric-blue/15 text-electric-blue";
    case "late":
      return "border-destructive/40 bg-destructive/15 text-destructive";
    case "draft":
      return "border-border bg-secondary text-muted-foreground";
    default:
      return "border-amber-accent/40 bg-amber-accent/15 text-amber-accent";
  }
}

function AssignmentsPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({ ...profileQuery(userId), enabled: configured && Boolean(userId) });
  const { data: assignments = [] } = useQuery({ ...myAssignmentsQuery(), enabled: configured });
  const { data: classes = [] } = useQuery({ ...myClassesQuery(), enabled: configured });
  const teachingClasses = classes.filter((c) => c.is_teacher);
  const canCreate = teachingClasses.length > 0 || profile?.account_type === "teacher" || !configured;

  const [filter, setFilter] = useState<WorkflowStatus>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  // Create form state
  const [classId, setClassId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [grade, setGrade] = useState("10");
  const [subject, setSubject] = useState<string>("Mathematics");
  const [opensAt, setOpensAt] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [maxMarks, setMaxMarks] = useState("50");
  const [criteria, setCriteria] = useState("");
  const [pubStatus, setPubStatus] = useState<"draft" | "published">("published");
  const [attachment, setAttachment] = useState<File | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to create assignments.");
      const targetClass = classId || teachingClasses[0]?.id;
      if (!targetClass) throw new Error("Create a class under My Classes first.");

      let attachmentPath: string | null = null;
      let attachmentName: string | null = null;
      if (attachment) {
        const clean = attachment.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `assignments/${targetClass}/${Date.now()}-${clean}`;
        const { error: upErr } = await supabase.storage
          .from("classroom-files")
          .upload(path, attachment, { upsert: false });
        if (upErr) throw new Error(`File upload failed: ${upErr.message}`);
        attachmentPath = path;
        attachmentName = attachment.name;
      }

      const payload: Record<string, unknown> = {
        class_id: targetClass,
        title: title.trim(),
        instructions: instructions.trim(),
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
      };
      // Optional extended columns from supabase-academic-upgrade.sql
      const extPayload = {
        ...payload,
        status: pubStatus,
        opens_at: opensAt ? new Date(opensAt).toISOString() : null,
        max_marks: maxMarks ? Number(maxMarks) : null,
        criteria: criteria.trim() || null,
        grade: Number(grade),
        subject,
        attachment_path: attachmentPath,
        attachment_name: attachmentName,
      };

      const { error } = await (supabase.from("assignments") as unknown as {
        insert: (row: Record<string, unknown>) => Promise<{ error: { message?: string } | null }>;
      }).insert(extPayload);
      if (error) {
        // Fall back to base schema columns if academic upgrade SQL has not yet been applied
        const retry = await supabase.from("assignments").insert({
          class_id: targetClass,
          title: title.trim(),
          instructions: instructions.trim(),
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
        });
        if (retry.error) throw retry.error;
      }
    },
    onSuccess: async () => {
      setOpen(false);
      setTitle("");
      setInstructions("");
      setCriteria("");
      setDueAt("");
      setOpensAt("");
      setAttachment(null);
      await queryClient.invalidateQueries({ queryKey: ["assignments"] });
      toast.success(pubStatus === "draft" ? "Draft assignment saved" : "Assignment published");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      const st = deriveStatus(a);
      if (filter !== "all" && st !== filter) return false;
      if (!q) return true;
      return a.title.toLowerCase().includes(q) || a.class_name.toLowerCase().includes(q);
    });
  }, [assignments, filter, search]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !instructions.trim()) {
      toast.error("Title and instructions are required.");
      return;
    }
    create.mutate();
  }

  return (
    <AppPage
      title="Assignments"
      intro="Complete assignment workflow with opening dates, deadlines, attachments, marking criteria, feedback, and status history."
      action={
        canCreate ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="hero" size="sm">
                <Plus className="mr-1.5 size-4" /> New Assignment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto bg-panel sm:max-w-xl">
              <DialogHeader>
                <DialogTitle>Create Assignment</DialogTitle>
              </DialogHeader>
              <form onSubmit={onSubmit} className="grid gap-3.5">
                {teachingClasses.length > 0 ? (
                  <div className="grid gap-1">
                    <Label htmlFor="as-class">Class</Label>
                    <Select value={classId || teachingClasses[0]!.id} onValueChange={setClassId}>
                      <SelectTrigger id="as-class" className="bg-background/60">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {teachingClasses.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            Grade {c.grade} · {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}

                <div className="grid gap-1">
                  <Label htmlFor="as-title">Title</Label>
                  <Input
                    id="as-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Algebra Word Problems Set 2"
                    className="bg-background/60"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="grid gap-1">
                    <Label htmlFor="as-grade">Grade</Label>
                    <Select value={grade} onValueChange={setGrade}>
                      <SelectTrigger id="as-grade" className="bg-background/60">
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
                  <div className="grid gap-1">
                    <Label htmlFor="as-subject">Subject</Label>
                    <Select value={subject} onValueChange={setSubject}>
                      <SelectTrigger id="as-subject" className="bg-background/60">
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
                    <Label htmlFor="as-marks">Max Marks</Label>
                    <Input
                      id="as-marks"
                      type="number"
                      min={1}
                      value={maxMarks}
                      onChange={(e) => setMaxMarks(e.target.value)}
                      className="bg-background/60 tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <Label htmlFor="as-open">Opening Date</Label>
                    <Input
                      id="as-open"
                      type="datetime-local"
                      value={opensAt}
                      onChange={(e) => setOpensAt(e.target.value)}
                      className="bg-background/60"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="as-due">Submission Deadline</Label>
                    <Input
                      id="as-due"
                      type="datetime-local"
                      value={dueAt}
                      onChange={(e) => setDueAt(e.target.value)}
                      className="bg-background/60"
                    />
                  </div>
                </div>

                <div className="grid gap-1">
                  <Label htmlFor="as-instructions">Instructions</Label>
                  <Textarea
                    id="as-instructions"
                    rows={3}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="bg-background/60"
                  />
                </div>

                <div className="grid gap-1">
                  <Label htmlFor="as-criteria">Assessment Criteria / Rubric</Label>
                  <Input
                    id="as-criteria"
                    value={criteria}
                    onChange={(e) => setCriteria(e.target.value)}
                    placeholder="e.g. Accuracy 60%, Working 25%, Presentation 15%"
                    className="bg-background/60"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-1">
                    <Label htmlFor="as-status">Publish Status</Label>
                    <Select value={pubStatus} onValueChange={(v) => setPubStatus(v as "draft" | "published")}>
                      <SelectTrigger id="as-status" className="bg-background/60">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">Save as Draft</SelectItem>
                        <SelectItem value="published">Publish Now</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="as-file">Reference Attachment</Label>
                    <label
                      htmlFor="as-file"
                      className="flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed border-border bg-background/50 px-3 text-xs text-muted-foreground hover:border-primary/50"
                    >
                      <Upload className="size-3.5 shrink-0" />
                      <span className="truncate">{attachment ? attachment.name : "Upload PDF/doc"}</span>
                      <input
                        id="as-file"
                        type="file"
                        className="sr-only"
                        onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>
                </div>

                <Button type="submit" variant="hero" disabled={!configured || create.isPending}>
                  {create.isPending ? "Saving…" : pubStatus === "draft" ? "Save Draft" : "Publish Assignment"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        ) : undefined
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((s) => (
          <Button
            key={s.key}
            size="sm"
            variant={filter === s.key ? "hero" : "outline"}
            onClick={() => setFilter(s.key)}
          >
            {s.label}
          </Button>
        ))}
      </div>

      <Panel
        title={`Assignment Tracker (${filtered.length})`}
        action={
          <Input
            placeholder="Search title or class…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56 bg-background/60"
          />
        }
      >
        {filtered.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No assignments match this filter"
            description="Teachers can create assignments with opening dates, deadlines, criteria, and attachments above. Student submissions and feedback appear automatically."
          />
        ) : (
          <div className="divide-y divide-border/70">
            {filtered.map((a) => {
              const st = deriveStatus(a);
              return (
                <Link
                  key={a.id}
                  to="/assignments/$assignmentId"
                  params={{ assignmentId: a.id }}
                  className="grid gap-2 py-4 transition-colors hover:bg-accent/25 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-2"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{a.class_name}</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" /> {formatCountdown(a.due_at)}
                      </span>
                      {a.is_teacher ? (
                        <span>
                          {a.submission_count ?? 0} submitted · {a.to_mark_count ?? 0} to mark
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {a.my_level ? <LevelBadge level={a.my_level} /> : null}
                    <Badge variant="outline" className={statusBadgeClass(st)}>
                      {st.replace("_", " ")}
                    </Badge>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Panel>
    </AppPage>
  );
}
