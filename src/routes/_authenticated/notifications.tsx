import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bell, CheckCheck, Megaphone, SlidersHorizontal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  academicDb,
  notificationPrefsQuery,
  type NotificationPreferences,
} from "@/lib/academic-queries";
import { appHead } from "@/lib/app-head";
import {
  announcementsQuery,
  dynamicDb,
  notificationsQuery,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/notifications")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Notifications & Reminders",
      "Manage academic alerts, announcements, read status, reminder schedules, and preferences.",
    ),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery(notificationsQuery(userId));
  const { data: announcements = [] } = useQuery(announcementsQuery());
  const { data: savedPrefs } = useQuery(notificationPrefsQuery(userId));

  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    user_id: userId,
    email_enabled: false,
    assignments: true,
    exams: true,
    results: true,
    timetable: true,
    attendance: true,
    announcements: true,
    security: true,
    reminder_hours_before: 24,
  });

  useEffect(() => {
    if (savedPrefs) setPrefs(savedPrefs);
  }, [savedPrefs]);

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const visible = useMemo(
    () => (filter === "unread" ? notifications.filter((n) => !n.read_at) : notifications),
    [notifications, filter],
  );

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await dynamicDb()
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message ?? "Could not update notification.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const unread = notifications.filter((n) => !n.read_at);
      await Promise.all(
        unread.map((n) =>
          dynamicDb()
            .from("notifications")
            .update({ read_at: new Date().toISOString() })
            .eq("id", n.id),
        ),
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
      toast.success("All notifications marked as read");
    },
  });

  const savePrefs = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) throw new Error("Connect Supabase to save preferences.");
      const { error } = await academicDb()
        .from("notification_preferences")
        .upsert(
          {
            ...prefs,
            user_id: userId,
            reminder_hours_before: Math.min(168, Math.max(1, Number(prefs.reminder_hours_before) || 24)),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );
      if (error) throw new Error(error.message ?? "Could not save notification preferences.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["notification-prefs", userId] });
      toast.success("Notification preferences saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleFields: { key: keyof NotificationPreferences; label: string; desc: string }[] = [
    { key: "email_enabled", label: "Optional Email Notifications", desc: "Receive non-urgent digests and alerts by email." },
    { key: "assignments", label: "Assignments & Deadlines", desc: "New work, reminders, teacher feedback, and returns." },
    { key: "exams", label: "Examinations", desc: "New timed exams and upcoming exam reminders." },
    { key: "results", label: "Published Results", desc: "Alerts when teachers publish your assessment grades." },
    { key: "timetable", label: "Timetable Changes", desc: "Lesson reschedules, room changes, and academic events." },
    { key: "attendance", label: "Attendance Updates", desc: "Notifications when attendance records are updated." },
    { key: "announcements", label: "Platform Announcements", desc: "School and platform-wide academic notices." },
    { key: "security", label: "Account & Security Alerts", desc: "Essential account verification and sign-in alerts." },
  ];

  return (
    <AppPage
      title="Notifications & Reminders"
      intro="Centralized alerts, announcements, read tracking, and customizable reminder schedules."
      action={
        unreadCount > 0 ? (
          <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
            <CheckCheck className="mr-1.5 size-4" /> Mark All Read ({unreadCount})
          </Button>
        ) : undefined
      }
    >
      <Tabs defaultValue="inbox" className="grid gap-5">
        <TabsList className="flex w-fit flex-wrap bg-panel/90">
          <TabsTrigger value="inbox">
            <Bell className="mr-1.5 size-4" /> Inbox ({unreadCount} unread)
          </TabsTrigger>
          <TabsTrigger value="announcements">
            <Megaphone className="mr-1.5 size-4" /> Announcements ({announcements.length})
          </TabsTrigger>
          <TabsTrigger value="preferences">
            <SlidersHorizontal className="mr-1.5 size-4" /> Preferences
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inbox" className="grid gap-4">
          <div className="flex gap-2">
            <Button size="sm" variant={filter === "all" ? "hero" : "outline"} onClick={() => setFilter("all")}>
              All ({notifications.length})
            </Button>
            <Button size="sm" variant={filter === "unread" ? "hero" : "outline"} onClick={() => setFilter("unread")}>
              Unread ({unreadCount})
            </Button>
          </div>

          <Panel title="Notification History">
            {visible.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="You are all caught up"
                description="Assignment deadlines, exam alerts, published results, timetable updates, and attendance notices will appear here."
              />
            ) : (
              <div className="grid gap-2.5">
                {visible.map((n) => (
                  <div
                    key={n.id}
                    className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-background/50 p-4 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{n.title}</span>
                        {!n.read_at ? <Badge variant="secondary">Unread</Badge> : null}
                        <Badge variant="outline" className="capitalize">
                          {n.kind}
                        </Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground">{n.body}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {new Date(n.created_at).toLocaleString()}
                      </p>
                    </div>
                    {!n.read_at ? (
                      <Button size="sm" variant="outline" onClick={() => markRead.mutate(n.id)}>
                        Mark Read
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="announcements">
          <Panel title="Academic & Platform Announcements">
            {announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements published"
                description="Important notices from administrators appear here."
              />
            ) : (
              <div className="grid gap-3">
                {announcements.map((a) => (
                  <article key={a.id} className="rounded-xl border border-border bg-background/50 p-4 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{a.title}</h3>
                      <Badge variant="outline" className="capitalize">
                        {a.category}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(a.published_at).toLocaleString()} · Audience: {a.audience}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{a.body}</p>
                  </article>
                ))}
              </div>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="preferences">
          <Panel title="Notification & Reminder Preferences" subtitle="Control non-essential channels and deadline reminder lead time.">
            <div className="grid max-w-2xl gap-3">
              {toggleFields.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">{item.label}</p>
                    <p className="text-xs text-muted-foreground">{item.desc}</p>
                  </div>
                  <Switch
                    checked={Boolean(prefs[item.key])}
                    disabled={item.key === "security"}
                    onCheckedChange={(checked) => setPrefs((p) => ({ ...p, [item.key]: checked }))}
                  />
                </div>
              ))}

              <div className="grid gap-2 rounded-xl border border-border bg-background/50 px-4 py-3">
                <Label htmlFor="reminder-hours">Upcoming Deadline Reminder Lead Time (hours)</Label>
                <Input
                  id="reminder-hours"
                  type="number"
                  min={1}
                  max={168}
                  value={String(prefs.reminder_hours_before)}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, reminder_hours_before: Number(e.target.value) }))
                  }
                  className="max-w-32 bg-background/60 tabular-nums"
                />
              </div>

              <div>
                <Button variant="hero" disabled={!configured || savePrefs.isPending} onClick={() => savePrefs.mutate()}>
                  Save Preferences
                </Button>
              </div>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>
    </AppPage>
  );
}
