import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LifeBuoy, Reply } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  dynamicDb,
  supportTicketsQuery,
  type SupportTicket,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/tickets")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Support Tickets",
      "Respond to student and teacher support inquiries and manage ticket statuses.",
    ),
  component: AdminTicketsPage,
});

const STATUS_BADGE: Record<SupportTicket["status"], string> = {
  open: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  in_progress: "border-electric-blue/40 bg-electric-blue/15 text-electric-blue",
  resolved: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  closed: "border-border bg-secondary text-muted-foreground",
};

function AdminTicketsPage() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: tickets = [], isLoading } = useQuery(supportTicketsQuery());

  const [filter, setFilter] = useState<"all" | SupportTicket["status"]>("open");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, SupportTicket["status"]>>({});

  const updateTicket = useMutation({
    mutationFn: async (input: {
      id: string;
      status: SupportTicket["status"];
      reply: string;
    }) => {
      if (!configured) throw new Error("Connect Supabase to respond to tickets.");
      const { error } = await dynamicDb()
        .from("support_tickets")
        .update({
          status: input.status,
          admin_reply: input.reply.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.id);
      if (error) throw new Error(error.message ?? "Could not update ticket.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["support-tickets"] });
      toast.success("Ticket updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = filter === "all" ? tickets : tickets.filter((t) => t.status === filter);

  return (
    <AppPage
      title="Support Tickets"
      intro="Review user requests, send replies, and update resolution statuses."
    >
      <div className="flex flex-wrap gap-2">
        {(["open", "in_progress", "resolved", "closed", "all"] as const).map((status) => (
          <Button
            key={status}
            size="sm"
            variant={filter === status ? "hero" : "outline"}
            onClick={() => setFilter(status)}
          >
            <span className="capitalize">{status.replace("_", " ")}</span> (
            {status === "all" ? tickets.length : tickets.filter((t) => t.status === status).length})
          </Button>
        ))}
      </div>

      <Panel title="Ticket Queue">
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading support tickets…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={LifeBuoy}
            title="No tickets in this queue"
            description="Student and teacher support submissions will appear here."
          />
        ) : (
          <div className="grid gap-4">
            {filtered.map((t) => {
              const draftReply = replyDrafts[t.id] ?? t.admin_reply ?? "";
              const draftStatus = statusDrafts[t.id] ?? t.status;
              return (
                <div
                  key={t.id}
                  className="grid gap-3 rounded-2xl border border-border bg-background/50 p-5 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-semibold">{t.subject}</h3>
                      <p className="text-xs capitalize text-muted-foreground">
                        {t.category} · User {t.user_id} · {new Date(t.created_at).toLocaleString()}
                      </p>
                    </div>
                    <Badge variant="outline" className={STATUS_BADGE[t.status]}>
                      {t.status.replace("_", " ")}
                    </Badge>
                  </div>

                  <p className="whitespace-pre-wrap text-muted-foreground">{t.message}</p>

                  <Textarea
                    rows={2}
                    placeholder="Write an admin response…"
                    value={draftReply}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    className="bg-background/60"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <Select
                      value={draftStatus}
                      onValueChange={(v) =>
                        setStatusDrafts((prev) => ({
                          ...prev,
                          [t.id]: v as SupportTicket["status"],
                        }))
                      }
                    >
                      <SelectTrigger className="w-40 bg-background/60">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      size="sm"
                      variant="hero"
                      disabled={!configured || updateTicket.isPending}
                      onClick={() =>
                        updateTicket.mutate({
                          id: t.id,
                          status: draftStatus,
                          reply: draftReply,
                        })
                      }
                    >
                      <Reply className="mr-1.5 size-4" /> Save Reply & Status
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </AppPage>
  );
}
