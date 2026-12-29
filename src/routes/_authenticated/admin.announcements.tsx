import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Megaphone, Send, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import {
  announcementsQuery,
  dynamicDb,
  type Announcement,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/announcements")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Announcements",
      "Publish targeted notices, updates, and maintenance alerts to students and teachers.",
    ),
  component: AdminAnnouncementsPage,
});

const CATEGORY_STYLE: Record<Announcement["category"], string> = {
  notice: "border-electric-blue/40 bg-electric-blue/15 text-electric-blue",
  important: "border-destructive/40 bg-destructive/15 text-destructive",
  update: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  maintenance: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
};

function AdminAnnouncementsPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: items = [], isLoading } = useQuery(announcementsQuery());

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<Announcement["audience"]>("all");
  const [category, setCategory] = useState<Announcement["category"]>("update");
  const [scheduledFor, setScheduledFor] = useState("");

  const publish = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) {
        throw new Error("Connect Supabase and sign in as an administrator to publish.");
      }
      const { error } = await dynamicDb().from("announcements").insert({
        author_id: userId,
        title: title.trim(),
        body: body.trim(),
        audience,
        category,
        scheduled_for: scheduledFor ? new Date(scheduledFor).toISOString() : null,
        published_at: new Date().toISOString(),
      });
      if (error) throw new Error(error.message ?? "Could not publish announcement.");
    },
    onSuccess: async () => {
      setTitle("");
      setBody("");
      setScheduledFor("");
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement published");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await dynamicDb().from("announcements").delete().eq("id", id);
      if (error) throw new Error(error.message ?? "Could not delete announcement.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
      toast.success("Announcement deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.error("Title and message are required.");
      return;
    }
    publish.mutate();
  }

  return (
    <AppPage
      title="Announcements"
      intro="Broadcast platform updates, exam reminders, or maintenance notices to specific roles."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title="New Announcement">
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="ann-title">Title</Label>
              <Input
                id="ann-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Term 1 Revision Pack Available"
                className="bg-background/60"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="ann-audience">Audience</Label>
                <Select
                  value={audience}
                  onValueChange={(v) => setAudience(v as Announcement["audience"])}
                >
                  <SelectTrigger id="ann-audience" className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users</SelectItem>
                    <SelectItem value="students">Students Only</SelectItem>
                    <SelectItem value="teachers">Teachers Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ann-category">Category</Label>
                <Select
                  value={category}
                  onValueChange={(v) => setCategory(v as Announcement["category"])}
                >
                  <SelectTrigger id="ann-category" className="bg-background/60">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="update">Update</SelectItem>
                    <SelectItem value="notice">Notice</SelectItem>
                    <SelectItem value="important">Important</SelectItem>
                    <SelectItem value="maintenance">Maintenance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ann-schedule">Schedule For (optional)</Label>
              <Input
                id="ann-schedule"
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="bg-background/60"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="ann-body">Message</Label>
              <Textarea
                id="ann-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write the announcement details…"
                className="bg-background/60"
              />
            </div>

            <Button type="submit" variant="hero" disabled={!configured || publish.isPending}>
              <Send className="mr-1.5 size-4" />
              {publish.isPending ? "Publishing…" : "Publish Announcement"}
            </Button>
          </form>
        </Panel>

        <Panel title="Published Announcements">
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading announcements…</p>
          ) : items.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No announcements yet"
              description="Announcements published from this console appear here."
            />
          ) : (
            <div className="grid gap-3">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-border bg-background/50 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{item.title}</h3>
                        <Badge variant="outline" className={CATEGORY_STYLE[item.category]}>
                          {item.category}
                        </Badge>
                        <Badge variant="secondary" className="capitalize">
                          {item.audience}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Published {new Date(item.published_at).toLocaleString()}
                        {item.scheduled_for
                          ? ` · Scheduled ${new Date(item.scheduled_for).toLocaleString()}`
                          : ""}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${item.title}`}
                      disabled={!configured || remove.isPending}
                      onClick={() => remove.mutate(item.id)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{item.body}</p>
                </article>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </AppPage>
  );
}
