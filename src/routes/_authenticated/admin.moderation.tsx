import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, ExternalLink, FileCheck2, MessageSquareWarning, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import { formatBytes } from "@/lib/offline-cache";
import {
  dynamicDb,
  resourcesQuery,
  type LearningResource,
} from "@/lib/platform-queries";
import {
  getSafeHref,
  isImageFile,
  isPdfFile,
  resolveResourceAccessUrl,
} from "@/lib/resource-upload";

export const Route = createFileRoute("/_authenticated/admin/moderation")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Content Moderation",
      "Approve, reject, or request corrections for teacher-uploaded CBC resources.",
    ),
  component: AdminModerationPage,
});

const STATUS_STYLE: Record<LearningResource["status"], string> = {
  pending: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  approved: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  rejected: "border-destructive/40 bg-destructive/15 text-destructive",
  correction_requested: "border-electric-blue/40 bg-electric-blue/15 text-electric-blue",
};

function AdminModerationPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: resources = [], isLoading } = useQuery(resourcesQuery());

  const [tab, setTab] = useState<"pending" | "approved" | "rejected" | "correction_requested">(
    "pending",
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [inspectItem, setInspectItem] = useState<{
    resource: LearningResource;
    url: string;
  } | null>(null);

  async function inspectAttachment(res: LearningResource) {
    try {
      const url = await resolveResourceAccessUrl(res);
      if (!url) {
        toast.info("No attachment or link on this resource.");
        return;
      }
      setInspectItem({ resource: res, url });
    } catch {
      toast.error("Could not load attachment preview.");
    }
  }

  const moderate = useMutation({
    mutationFn: async (input: {
      id: string;
      status: LearningResource["status"];
      note: string;
    }) => {
      if (!configured) throw new Error("Connect Supabase to moderate content.");
      const { error } = await dynamicDb()
        .from("learning_resources")
        .update({
          status: input.status,
          moderation_note: input.note.trim() || null,
          moderated_by: userId || null,
          moderated_at: new Date().toISOString(),
        })
        .eq("id", input.id);
      if (error) throw new Error(error.message ?? "Moderation update failed.");
    },
    onSuccess: async (_, vars) => {
      await queryClient.invalidateQueries({ queryKey: ["learning-resources"] });
      toast.success(`Resource marked ${vars.status.replace("_", " ")}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = resources.filter((r) => r.status === tab);

  return (
    <AppPage
      title="Content Moderation"
      intro="Review uploaded PDFs, notes, revision packs, and video lessons before they appear in the Digital Library."
    >
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["pending", "Pending"],
            ["approved", "Approved"],
            ["correction_requested", "Correction Requested"],
            ["rejected", "Rejected"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={tab === key ? "hero" : "outline"}
            onClick={() => setTab(key)}
          >
            {label} ({resources.filter((r) => r.status === key).length})
          </Button>
        ))}
      </div>

      <Panel title="Moderation Queue">
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading resources…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            title={`No ${tab.replace("_", " ")} resources`}
            description="Teacher uploads matching this status will appear here for review."
          />
        ) : (
          <div className="grid gap-4">
            {filtered.map((res) => (
              <div
                key={res.id}
                className="grid gap-3 rounded-2xl border border-border bg-background/50 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-semibold">{res.title}</h3>
                    <p className="text-xs text-muted-foreground">
                      Grade {res.grade} · {res.subject} · {res.resource_type.toUpperCase()} ·{" "}
                      {new Date(res.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="outline" className={STATUS_STYLE[res.status]}>
                    {res.status.replace("_", " ")}
                  </Badge>
                </div>

                {res.description ? (
                  <p className="text-sm text-muted-foreground">{res.description}</p>
                ) : null}

                {getSafeHref(res.external_url) ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Link:</span>
                    <a
                      href={getSafeHref(res.external_url) ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 break-all text-cyan-accent hover:underline"
                    >
                      {getSafeHref(res.external_url)}
                      <ExternalLink className="size-3 shrink-0" aria-hidden />
                    </a>
                  </div>
                ) : res.file_path ? (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-muted-foreground">
                      Attachment: {res.file_name ?? "Uploaded file"}
                      {res.file_size_bytes ? ` (${formatBytes(res.file_size_bytes)})` : ""}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-cyan-accent"
                      onClick={() => void inspectAttachment(res)}
                    >
                      <ExternalLink className="mr-1 size-3.5" aria-hidden /> Inspect
                    </Button>
                  </div>
                ) : null}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Input
                    placeholder="Moderation note for teacher (optional)"
                    value={notes[res.id] ?? res.moderation_note ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [res.id]: e.target.value }))
                    }
                    className="bg-background/60"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={!configured || moderate.isPending}
                      onClick={() =>
                        moderate.mutate({
                          id: res.id,
                          status: "approved",
                          note: notes[res.id] ?? "",
                        })
                      }
                      className="bg-emerald-accent/20 text-emerald-accent hover:bg-emerald-accent/30"
                    >
                      <CheckCircle2 className="mr-1.5 size-4" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!configured || moderate.isPending}
                      onClick={() =>
                        moderate.mutate({
                          id: res.id,
                          status: "correction_requested",
                          note: notes[res.id] ?? "",
                        })
                      }
                    >
                      <MessageSquareWarning className="mr-1.5 size-4" /> Correction
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={!configured || moderate.isPending}
                      onClick={() =>
                        moderate.mutate({
                          id: res.id,
                          status: "rejected",
                          note: notes[res.id] ?? "",
                        })
                      }
                    >
                      <XCircle className="mr-1.5 size-4" /> Reject
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Dialog
        open={Boolean(inspectItem)}
        onOpenChange={(open) => {
          if (!open) setInspectItem(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto bg-panel sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{inspectItem?.resource.title}</DialogTitle>
          </DialogHeader>
          {inspectItem ? (
            <div className="grid gap-3">
              {inspectItem.resource.resource_type === "image" ||
              isImageFile({
                type: inspectItem.resource.mime_type,
                name: inspectItem.resource.file_name,
              }) ? (
                <img
                  src={inspectItem.url}
                  alt={inspectItem.resource.title}
                  className="max-h-[65vh] w-full rounded-xl border border-border object-contain bg-background/60"
                />
              ) : isPdfFile({
                  type: inspectItem.resource.mime_type,
                  name: inspectItem.resource.file_name,
                }) ? (
                <iframe
                  src={inspectItem.url}
                  title={inspectItem.resource.title}
                  className="h-[65vh] w-full rounded-xl border border-border bg-white"
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Open this file in a new tab to inspect its contents.
                </p>
              )}
              <div className="flex justify-end">
                <Button asChild variant="outline" className="rounded-xl">
                  <a href={inspectItem.url} target="_blank" rel="noopener noreferrer">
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
