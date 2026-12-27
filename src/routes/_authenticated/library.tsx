import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  Bookmark,
  Download,
  FileText,
  Library,
  Search,
  Upload,
  Video,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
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
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import { formatBytes, saveResourceOffline } from "@/lib/offline-cache";
import {
  CBC_SUBJECTS,
  dynamicDb,
  resourcesQuery,
  type LearningResource,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/library")({
  head: () => appHead("Digital Library", "Search and access approved CBC learning materials and video lessons."),
  validateSearch: (search: Record<string, unknown>): { q?: string | undefined } =>
    typeof search["q"] === "string" && search["q"].length > 0 ? { q: search["q"] } : {},
  component: LibraryPage,
});

function LibraryPage() {
  const { userId, previewMode } = Route.useRouteContext();
  const search = Route.useSearch();
  const queryClient = useQueryClient();
  const configured = !previewMode && isSupabaseConfigured();

  const { data: resources = [] } = useQuery({ ...resourcesQuery(), enabled: configured });

  const [q, setQ] = useState(search.q ?? "");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [uploadOpen, setUploadOpen] = useState(false);

  // Upload state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [uGrade, setUGrade] = useState("10");
  const [uSubject, setUSubject] = useState<string>("Mathematics");
  const [uType, setUType] = useState<LearningResource["resource_type"]>("pdf");
  const [uStrand, setUStrand] = useState("");
  const [uPremium, setUPremium] = useState(false);

  const visible = resources.filter((r) => {
    const matchesQ =
      !q.trim() ||
      r.title.toLowerCase().includes(q.toLowerCase()) ||
      r.subject.toLowerCase().includes(q.toLowerCase()) ||
      (r.strand ?? "").toLowerCase().includes(q.toLowerCase());
    const matchesGrade = gradeFilter === "all" || String(r.grade) === gradeFilter;
    const matchesSubject = subjectFilter === "all" || r.subject === subjectFilter;
    const matchesType = typeFilter === "all" || r.resource_type === typeFilter;
    return matchesQ && matchesGrade && matchesSubject && matchesType;
  });

  async function submitResource(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    if (!configured) {
      toast.info("Connect Supabase to save uploaded resources in the Digital Library.");
      return;
    }
    const { error } = await dynamicDb().from("learning_resources").insert({
      uploader_id: userId,
      title: title.trim(),
      description: description.trim() || null,
      resource_type: uType,
      grade: Number(uGrade),
      subject: uSubject,
      strand: uStrand.trim() || null,
      is_premium: uPremium,
      status: "pending",
    });
    if (error) {
      toast.error("Could not upload resource.");
      return;
    }
    setTitle("");
    setDescription("");
    setUStrand("");
    setUploadOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["learning-resources"] });
    toast.success("Resource submitted for review.");
  }

  async function handleBookmark(resourceId: string) {
    if (!configured) {
      toast.info("Connect Supabase to bookmark resources to your account.");
      return;
    }
    const { error } = await dynamicDb()
      .from("resource_bookmarks")
      .insert({ user_id: userId, resource_id: resourceId });
    if (error) toast.error("Already bookmarked or unavailable.");
    else toast.success("Saved to bookmarks.");
  }

  async function handleOfflineSave(r: LearningResource) {
    if (!r.file_path) {
      toast.info("No downloadable file attached to this resource yet.");
      return;
    }
    try {
      await saveResourceOffline(r.file_path, r.title);
      toast.success(`"${r.title}" saved for offline study.`);
    } catch {
      toast.error("Could not download resource for offline access.");
    }
  }

  return (
    <AppPage
      title="Digital Library"
      intro="Approved CBC learning notes, PDFs, revision packs, and video lessons organized by grade and strand."
      action={
        <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-xl bg-gradient-brand shadow-glow">
              <Upload className="mr-1.5 size-4" /> Submit Resource
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-panel">
            <DialogHeader>
              <DialogTitle>Submit Learning Resource</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => void submitResource(e)} className="grid gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="lib-title">Title</Label>
                <Input
                  id="lib-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Grade 9 Algebra Notes"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="lib-grade">Grade</Label>
                  <Select value={uGrade} onValueChange={setUGrade}>
                    <SelectTrigger id="lib-grade">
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
                <div className="grid gap-1.5">
                  <Label htmlFor="lib-type">Type</Label>
                  <Select
                    value={uType}
                    onValueChange={(v) => setUType(v as LearningResource["resource_type"])}
                  >
                    <SelectTrigger id="lib-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pdf">PDF Document</SelectItem>
                      <SelectItem value="notes">Notes</SelectItem>
                      <SelectItem value="video">Video Lesson</SelectItem>
                      <SelectItem value="revision">Revision Material</SelectItem>
                      <SelectItem value="assessment">Assessment</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="lib-subject">Subject</Label>
                <Select value={uSubject} onValueChange={setUSubject}>
                  <SelectTrigger id="lib-subject">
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
                <Label htmlFor="lib-strand">Strand / Sub-strand</Label>
                <Input
                  id="lib-strand"
                  value={uStrand}
                  onChange={(e) => setUStrand(e.target.value)}
                  placeholder="Optional curriculum strand"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="lib-desc">Description</Label>
                <Textarea
                  id="lib-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={uPremium}
                  onChange={(e) => setUPremium(e.target.checked)}
                />
                Mark as Premium resource (KSh 100 plan)
              </label>
              <Button type="submit" className="rounded-xl bg-gradient-brand">
                Submit for Approval
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      }
    >
      <Panel>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_9rem_12rem_10rem]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, subject, or strand…"
              aria-label="Search library"
              className="rounded-xl bg-background/60 pl-9"
            />
          </div>
          <Select value={gradeFilter} onValueChange={setGradeFilter}>
            <SelectTrigger aria-label="Filter by grade" className="rounded-xl bg-background/60">
              <SelectValue placeholder="All grades" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All grades</SelectItem>
              {GRADES.map((g) => (
                <SelectItem key={g} value={String(g)}>
                  Grade {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={subjectFilter} onValueChange={setSubjectFilter}>
            <SelectTrigger aria-label="Filter by subject" className="rounded-xl bg-background/60">
              <SelectValue placeholder="All subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {CBC_SUBJECTS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger aria-label="Filter by type" className="rounded-xl bg-background/60">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="pdf">PDF</SelectItem>
              <SelectItem value="notes">Notes</SelectItem>
              <SelectItem value="video">Video</SelectItem>
              <SelectItem value="revision">Revision</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-6">
          {visible.length === 0 ? (
            <EmptyState icon={Library} title="No approved resources yet">
              Resources uploaded by teachers and approved by administrators will appear here.
            </EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((r) => (
                <article
                  key={r.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-background/50 p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-medium text-cyan-accent capitalize">
                        {r.resource_type === "video" ? (
                          <Video className="size-3.5" aria-hidden />
                        ) : (
                          <FileText className="size-3.5" aria-hidden />
                        )}
                        {r.resource_type}
                      </span>
                      <span>
                        Grade {r.grade} · {r.is_premium ? "Premium" : "Free"}
                      </span>
                    </div>
                    <h3 className="mt-2 font-semibold leading-snug">{r.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {r.subject}
                      {r.strand ? ` · ${r.strand}` : ""}
                    </p>
                    {r.description ? (
                      <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                        {r.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {format(new Date(r.created_at), "d MMM yyyy")}
                      {r.file_size_bytes ? ` · ${formatBytes(r.file_size_bytes)}` : ""}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Bookmark ${r.title}`}
                        onClick={() => void handleBookmark(r.id)}
                      >
                        <Bookmark className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        aria-label={`Save ${r.title} offline`}
                        onClick={() => void handleOfflineSave(r)}
                      >
                        <Download className="size-4" />
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </Panel>
    </AppPage>
  );
}
