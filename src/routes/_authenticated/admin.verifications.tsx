import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, CheckCircle2, Info, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import {
  dynamicDb,
  verificationsQuery,
  type TeacherVerification,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/verifications")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Teacher Verifications",
      "Review educator TSC numbers, qualifications, and approve or request additional info.",
    ),
  component: AdminVerificationsPage,
});

const STATUS_STYLE: Record<TeacherVerification["status"], string> = {
  pending: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  approved: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  rejected: "border-destructive/40 bg-destructive/15 text-destructive",
  info_requested: "border-electric-blue/40 bg-electric-blue/15 text-electric-blue",
};

function AdminVerificationsPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: items = [], isLoading } = useQuery(verificationsQuery());

  const [filter, setFilter] = useState<"all" | TeacherVerification["status"]>("pending");
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const review = useMutation({
    mutationFn: async (input: {
      row: TeacherVerification;
      status: TeacherVerification["status"];
      note: string;
    }) => {
      if (!configured) throw new Error("Connect Supabase to review verifications.");
      const { error } = await dynamicDb()
        .from("teacher_verifications")
        .update({
          status: input.status,
          reviewer_notes: input.note.trim() || null,
          reviewed_by: userId || null,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", input.row.id);
      if (error) throw new Error(error.message ?? "Could not update verification status.");

      await dynamicDb()
        .from("profiles")
        .update({
          is_verified: input.status === "approved",
          verification_status: input.status,
        })
        .eq("id", input.row.teacher_id);
    },
    onSuccess: async (_, vars) => {
      await queryClient.invalidateQueries({ queryKey: ["teacher-verifications"] });
      toast.success(`Verification marked ${vars.status.replace("_", " ")}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = filter === "all" ? items : items.filter((item) => item.status === filter);

  return (
    <AppPage
      title="Teacher Verifications"
      intro="Approve qualified educators, request clarification, or decline incomplete submissions."
    >
      <div className="flex flex-wrap gap-2">
        {(["pending", "approved", "info_requested", "rejected", "all"] as const).map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={filter === tab ? "hero" : "outline"}
            onClick={() => setFilter(tab)}
          >
            {tab === "all" ? "All" : tab.replace("_", " ")} (
            {tab === "all" ? items.length : items.filter((i) => i.status === tab).length})
          </Button>
        ))}
      </div>

      <Panel title="Verification Queue">
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading verification requests…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={BadgeCheck}
            title="No verification requests here"
            description="Teacher credential submissions matching this filter will appear in this queue."
          />
        ) : (
          <div className="grid gap-4">
            {filtered.map((row) => (
              <div
                key={row.id}
                className="grid gap-4 rounded-2xl border border-border bg-background/50 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display font-semibold">
                      {row.tsc_number ? `TSC #${row.tsc_number}` : "No TSC number provided"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Teacher ID: {row.teacher_id} · Submitted{" "}
                      {new Date(row.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="outline" className={STATUS_STYLE[row.status]}>
                    {row.status.replace("_", " ")}
                  </Badge>
                </div>

                <div className="text-sm">
                  <p className="font-medium text-foreground">Qualifications</p>
                  <p className="mt-1 text-muted-foreground">{row.qualifications}</p>
                  {row.notes ? (
                    <p className="mt-2 text-xs text-muted-foreground">Notes: {row.notes}</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Input
                    placeholder="Reviewer note (optional)"
                    value={notesById[row.id] ?? row.reviewer_notes ?? ""}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [row.id]: e.target.value }))
                    }
                    className="bg-background/60"
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={!configured || review.isPending}
                      onClick={() =>
                        review.mutate({
                          row,
                          status: "approved",
                          note: notesById[row.id] ?? "",
                        })
                      }
                      className="bg-emerald-accent/20 text-emerald-accent hover:bg-emerald-accent/30"
                    >
                      <CheckCircle2 className="mr-1.5 size-4" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!configured || review.isPending}
                      onClick={() =>
                        review.mutate({
                          row,
                          status: "info_requested",
                          note: notesById[row.id] ?? "",
                        })
                      }
                    >
                      <Info className="mr-1.5 size-4" /> Request Info
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={!configured || review.isPending}
                      onClick={() =>
                        review.mutate({
                          row,
                          status: "rejected",
                          note: notesById[row.id] ?? "",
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
    </AppPage>
  );
}
