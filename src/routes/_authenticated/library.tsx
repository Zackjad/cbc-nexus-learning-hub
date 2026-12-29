import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  Bookmark,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Library,
  Link2,
  Search,
  Upload,
  Video,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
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
import {
  getSafeHref,
  isImageFile,
  isPdfFile,
  normalizeSafeResourceUrl,
  removeUploadedResourceFile,
  resolveResourceAccessUrl,
  uploadResourceFile,
  validateResourceFile,
  type ResourceSubmissionKind,
} from "@/lib/resource-upload";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/library")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Digital Library",
      "Search, submit, and access approved CBC PDFs, images, links, notes, and video lessons.",
    ),
  validateSearch: (search: Record<string, unknown>): { q?: string | undefined } =>
    typeof search["q"] === "string" && search["q"].length > 0 ? { q: search["q"] } : {},
  component: LibraryPage,
});

function ResourceTypeBadge({ type }: { type: LearningResource["resource_type"] }) {
  const Icon =
    type === "video"
      ? Video
      : type === "image"
        ? ImageIcon
        : type === "link"
          ? Link2
          : FileText;
  return (
    <span className="inline-flex items-center gap-1.5 font-medium text-cyan-accent capitalize">
      <Icon className="size-3.5" aria-hidden />
      {type}
    </span>
  );
}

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

  // Submission state
  const [submitKind, setSubmitKind] = useState<ResourceSubmissionKind>("pdf");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [uGrade, setUGrade] = useState("10");
  const [uSubject, setUSubject] = useState<string>("Mathematics");
  const [uType, setUType] = useState<LearningResource["resource_type"]>("pdf");
  const [uStrand, setUStrand] = useState("");
  const [uPremium, setUPremium] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // In-app preview state for PDFs & images
  const [previewResource, setPreviewResource] = useState<{
    resource: LearningResource;
    url: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedFile || !isImageFile(selectedFile)) {
      setImagePreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(selectedFile);
    setImagePreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [selectedFile]);

  function resetForm() {
    setTitle("");
    setDescription("");
    setUStrand("");
    setUPremium(false);
    setSelectedFile(null);
    setLinkUrl("");
    setFormError(null);
    setSubmitKind("pdf");
    setUType("pdf");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleSelectKind(kind: ResourceSubmissionKind) {
    setSubmitKind(kind);
    setFormError(null);
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (kind === "pdf") {
      if (uType === "image" || uType === "link") setUType("pdf");
    } else if (kind === "image") {
      setUType("image");
    } else {
      setUType("link");
    }
  }

  function handleTypeSelect(value: LearningResource["resource_type"]) {
    setUType(value);
    setFormError(null);
    if (value === "image") {
      setSubmitKind("image");
      if (selectedFile && !isImageFile(selectedFile)) setSelectedFile(null);
    } else if (value === "link") {
      setSubmitKind("link");
      setSelectedFile(null);
    } else if (value === "pdf") {
      setSubmitKind("pdf");
      if (selectedFile && isImageFile(selectedFile)) setSelectedFile(null);
    }
  }

  function handleFilePicked(file: File | null) {
    setFormError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validation = validateResourceFile(file, submitKind === "image" ? "image" : "pdf");
    if (!validation.ok) {
      setFormError(validation.error);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    setSelectedFile(file);
  }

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
    setFormError(null);

    if (!title.trim()) {
      setFormError("Please enter a title for your resource.");
      return;
    }

    let validatedExternalUrl: string | null = null;
    if (submitKind === "link") {
      const checked = normalizeSafeResourceUrl(linkUrl);
      if (!checked.ok) {
        setFormError(checked.error);
        return;
      }
      validatedExternalUrl = checked.url;
    } else if (!selectedFile) {
      setFormError(
        submitKind === "image"
          ? "Please select an image file (PNG, JPG, WebP, or GIF)."
          : "Please select a PDF or document file to upload.",
      );
      return;
    } else {
      const check = validateResourceFile(selectedFile, submitKind);
      if (!check.ok) {
        setFormError(check.error);
        return;
      }
    }

    if (!configured) {
      toast.info(
        "Connect Supabase to upload PDFs, images, and links to the Digital Library.",
      );
      return;
    }

    setSubmitting(true);
    let filePath: string | null = null;
    try {
      let fileName: string | null = null;
      let fileSizeBytes: number | null = null;
      let mimeType: string | null = null;

      if (selectedFile) {
        const uploaded = await uploadResourceFile(userId, selectedFile);
        filePath = uploaded.filePath;
        fileName = uploaded.fileName;
        fileSizeBytes = uploaded.fileSizeBytes;
        mimeType = uploaded.mimeType;
      }

      const { error } = await dynamicDb().from("learning_resources").insert({
        uploader_id: userId,
        title: title.trim(),
        description: description.trim() || null,
        resource_type: uType,
        grade: Number(uGrade),
        subject: uSubject,
        strand: uStrand.trim() || null,
        file_path: filePath,
        file_name: fileName,
        file_size_bytes: fileSizeBytes,
        mime_type: mimeType,
        external_url: validatedExternalUrl,
        is_premium: uPremium,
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
        setFormError(
          detail.toLowerCase().includes("row-level security")
            ? `Resource row rejected by RLS: ${detail}. Verify the resource INSERT policy is applied.`
            : `Could not submit resource: ${detail}`,
        );
        return;
      }

      resetForm();
      setUploadOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["learning-resources"] });
      toast.success("Resource submitted for review.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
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

  async function handleOpenPreview(r: LearningResource) {
    if (!configured) {
      toast.info("Connect Supabase to view uploaded files.");
      return;
    }
    setLoadingPreviewId(r.id);
    try {
      const url = await resolveResourceAccessUrl(r);
      if (!url) {
        toast.info("No file or link is attached to this resource yet.");
        return;
      }
      setPreviewResource({ resource: r, url });
    } catch {
      toast.error("Could not open resource.");
    } finally {
      setLoadingPreviewId(null);
    }
  }

  async function handleOfflineSave(r: LearningResource) {
    if (!configured) {
      toast.info("Connect Supabase to download resources for offline study.");
      return;
    }
    if (!r.file_path) {
      toast.info("External links can be opened online; attach a file for offline study.");
      return;
    }
    try {
      const signedUrl = await resolveResourceAccessUrl({ external_url: null, file_path: r.file_path });
      if (!signedUrl) {
        toast.error("Could not retrieve downloadable file.");
        return;
      }
      await saveResourceOffline(signedUrl, r.title);
      toast.success(`"${r.title}" saved for offline study.`);
    } catch {
      toast.error("Could not download resource for offline access.");
    }
  }

  const acceptAttr =
    submitKind === "image"
      ? "image/png,image/jpeg,image/webp,image/gif,.png,.jpg,.jpeg,.webp,.gif"
      : ".pdf,.doc,.docx,application/pdf";

  return (
    <AppPage
      title="Digital Library"
      intro="Approved CBC PDFs, images, curated links, revision packs, and video lessons organized by grade and strand."
      action={
        <Dialog
          open={uploadOpen}
          onOpenChange={(next) => {
            setUploadOpen(next);
            if (!next) setFormError(null);
          }}
        >
          <DialogTrigger asChild>
            <Button className="rounded-xl bg-gradient-brand shadow-glow">
              <Upload className="mr-1.5 size-4" /> Submit Resource
            </Button>
          </DialogTrigger>
          <DialogContent className="max-h-[90vh] overflow-y-auto bg-panel sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Submit Learning Resource</DialogTitle>
            </DialogHeader>
            <form onSubmit={(e) => void submitResource(e)} className="grid gap-3.5">
              {/* Resource Submission Kind Tabs */}
              <div className="grid gap-1.5">
                <Label>What are you submitting?</Label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-background/60 p-1">
                  {(
                    [
                      { id: "pdf", label: "PDF / Doc", icon: FileText },
                      { id: "image", label: "Image", icon: ImageIcon },
                      { id: "link", label: "Link", icon: Link2 },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectKind(item.id)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors",
                        submitKind === item.id
                          ? "bg-gradient-brand text-white shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <item.icon className="size-3.5" aria-hidden />
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Attachment Input matching selected kind */}
              {submitKind === "link" ? (
                <div className="grid gap-1.5">
                  <Label htmlFor="lib-link-url">Resource URL</Label>
                  <Input
                    id="lib-link-url"
                    type="url"
                    inputMode="url"
                    value={linkUrl}
                    onChange={(e) => {
                      setLinkUrl(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    placeholder="https://example.com/cbc-algebra-guide"
                    className="rounded-xl bg-background/60"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Paste a safe https:// or http:// link (articles, Google Drive, YouTube, KICD portals).
                  </p>
                </div>
              ) : (
                <div className="grid gap-2">
                  <Label htmlFor="lib-file-input">
                    {submitKind === "image" ? "Upload Image" : "Upload PDF or Document"}
                  </Label>
                  <input
                    id="lib-file-input"
                    ref={fileInputRef}
                    type="file"
                    accept={acceptAttr}
                    className="hidden"
                    onChange={(e) => handleFilePicked(e.target.files?.[0] ?? null)}
                  />
                  {selectedFile ? (
                    <div className="rounded-xl border border-accent-strong/40 bg-background/60 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {submitKind === "image" && imagePreviewUrl ? (
                            <img
                              src={imagePreviewUrl}
                              alt="Selected resource preview"
                              className="size-12 shrink-0 rounded-lg object-cover border border-border"
                            />
                          ) : (
                            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-lilac">
                              <FileText className="size-5" aria-hidden />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{selectedFile.name}</p>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {formatBytes(selectedFile.size)}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 shrink-0"
                          aria-label="Remove selected file"
                          onClick={() => handleFilePicked(null)}
                        >
                          <X className="size-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="grid justify-items-center gap-1.5 rounded-xl border border-dashed border-accent-strong/50 bg-primary/5 px-4 py-5 text-center transition-colors hover:border-accent-strong hover:bg-primary/10"
                    >
                      {submitKind === "image" ? (
                        <ImageIcon className="size-6 text-lilac" aria-hidden />
                      ) : (
                        <FileText className="size-6 text-lilac" aria-hidden />
                      )}
                      <span className="text-sm font-medium">
                        {submitKind === "image"
                          ? "Click to choose an image"
                          : "Click to choose a PDF or document"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {submitKind === "image"
                          ? "PNG, JPG, WebP, GIF (max 25 MB)"
                          : "PDF, DOC, DOCX (max 50 MB)"}
                      </span>
                    </button>
                  )}
                </div>
              )}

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
                  <Label htmlFor="lib-type">Category</Label>
                  <Select
                    value={uType}
                    onValueChange={(v) => handleTypeSelect(v as LearningResource["resource_type"])}
                  >
                    <SelectTrigger id="lib-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pdf">PDF Document</SelectItem>
                      <SelectItem value="image">Image / Diagram</SelectItem>
                      <SelectItem value="link">External Link</SelectItem>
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
                  rows={2}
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

              {formError ? (
                <p
                  role="alert"
                  className="rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  {formError}
                </p>
              ) : null}

              <Button type="submit" disabled={submitting} className="rounded-xl bg-gradient-brand">
                {submitting ? "Submitting…" : "Submit for Approval"}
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
              <SelectItem value="image">Image</SelectItem>
              <SelectItem value="link">Link</SelectItem>
              <SelectItem value="notes">Notes</SelectItem>
              <SelectItem value="video">Video</SelectItem>
              <SelectItem value="revision">Revision</SelectItem>
              <SelectItem value="assessment">Assessment</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="mt-6">
          {visible.length === 0 ? (
            <EmptyState icon={Library} title="No approved resources yet">
              Resources submitted as PDFs, images, or links and approved by administrators will appear here.
            </EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((r) => {
                const safeExternal = getSafeHref(r.external_url);
                const hasFile = Boolean(r.file_path);

                return (
                  <article
                    key={r.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-background/50 p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <ResourceTypeBadge type={r.resource_type} />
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
                      {r.file_name ? (
                        <p className="mt-2 truncate text-[11px] text-muted-foreground/80">
                          File: {r.file_name}
                        </p>
                      ) : safeExternal ? (
                        <p className="mt-2 truncate text-[11px] text-cyan-accent/90">
                          {safeExternal}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-3">
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {format(new Date(r.created_at), "d MMM yyyy")}
                        {r.file_size_bytes ? ` · ${formatBytes(r.file_size_bytes)}` : ""}
                      </span>
                      <div className="flex items-center gap-1">
                        {safeExternal ? (
                          <Button asChild type="button" variant="ghost" size="icon" className="size-8">
                            <a
                              href={safeExternal}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open link for ${r.title}`}
                            >
                              <ExternalLink className="size-4 text-cyan-accent" />
                            </a>
                          </Button>
                        ) : hasFile ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            disabled={loadingPreviewId === r.id}
                            aria-label={`View ${r.title}`}
                            onClick={() => void handleOpenPreview(r)}
                          >
                            <ExternalLink className="size-4 text-cyan-accent" />
                          </Button>
                        ) : null}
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
                );
              })}
            </div>
          )}
        </div>
      </Panel>

      {/* In-app Preview Dialog for Uploaded Images & PDFs */}
      <Dialog
        open={Boolean(previewResource)}
        onOpenChange={(open) => {
          if (!open) setPreviewResource(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto bg-panel sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{previewResource?.resource.title}</DialogTitle>
          </DialogHeader>
          {previewResource ? (
            <div className="grid gap-3">
              {previewResource.resource.resource_type === "image" ||
              isImageFile({
                type: previewResource.resource.mime_type,
                name: previewResource.resource.file_name,
              }) ? (
                <img
                  src={previewResource.url}
                  alt={previewResource.resource.title}
                  className="max-h-[65vh] w-full rounded-xl border border-border object-contain bg-background/60"
                />
              ) : isPdfFile({
                  type: previewResource.resource.mime_type,
                  name: previewResource.resource.file_name,
                }) ? (
                <iframe
                  src={previewResource.url}
                  title={previewResource.resource.title}
                  className="h-[65vh] w-full rounded-xl border border-border bg-white"
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Open this resource in a new tab to view or download it.
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button asChild variant="outline" className="rounded-xl">
                  <a href={previewResource.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-1.5 size-4" /> Open in New Tab
                  </a>
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </AppPage>
  );
}
