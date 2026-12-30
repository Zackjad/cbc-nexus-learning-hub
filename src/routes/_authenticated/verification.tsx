import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Clock, ShieldAlert, UploadCloud } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/account-queries";
import { appHead } from "@/lib/app-head";
import {
  dynamicDb,
  verificationsQuery,
  type TeacherVerification,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/verification")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Teacher Verification",
      "Submit your TSC number and teaching qualifications for administrator verification.",
    ),
  component: VerificationPage,
});

const STATUS_STYLE: Record<TeacherVerification["status"], string> = {
  pending: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  approved: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  rejected: "border-destructive/40 bg-destructive/15 text-destructive",
  info_requested: "border-electric-blue/40 bg-electric-blue/15 text-electric-blue",
};

function VerificationPage() {
  const { userId } = Route.useRouteContext();
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    ...profileQuery(userId),
    enabled: configured && Boolean(userId),
  });
  const { data: verifications = [] } = useQuery(verificationsQuery());

  const myVerifications = verifications.filter((v) => !userId || v.teacher_id === userId);
  const latestStatus = myVerifications[0]?.status ?? null;

  const [tscNumber, setTscNumber] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [notes, setNotes] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);

  const submit = useMutation({
    mutationFn: async () => {
      if (!configured || !userId) {
        throw new Error("Connect Supabase and sign in to submit verification.");
      }

      let documentPath: string | null = null;
      if (docFile) {
        const cleanName = docFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${userId}/${Date.now()}-${cleanName}`;
        const { error: uploadError } = await supabase.storage
          .from("verification-docs")
          .upload(path, docFile, { upsert: false });
        if (uploadError) {
          throw new Error(`Document upload failed: ${uploadError.message}`);
        }
        documentPath = path;
      }

      const { error } = await dynamicDb().from("teacher_verifications").insert({
        teacher_id: userId,
        tsc_number: tscNumber.trim() || null,
        qualifications: qualifications.trim(),
        document_path: documentPath,
        notes: notes.trim() || null,
        status: "pending",
      });
      if (error) throw new Error(error.message ?? "Could not submit verification request.");
    },
    onSuccess: async () => {
      setTscNumber("");
      setQualifications("");
      setNotes("");
      setDocFile(null);
      await queryClient.invalidateQueries({ queryKey: ["teacher-verifications"] });
      toast.success("Verification request submitted for review");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!qualifications.trim()) {
      toast.error("Please list your teaching qualifications.");
      return;
    }
    submit.mutate();
  }

  if (configured && profile?.account_type === "student") {
    return (
      <AppPage title="Teacher Verification" intro="This area is reserved for teachers.">
        <EmptyState
          icon={ShieldAlert}
          title="Educator accounts only"
          description="Teacher verification is only required for teacher accounts uploading curriculum resources."
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/dashboard">Back to Student Dashboard</Link>
            </Button>
          }
        />
      </AppPage>
    );
  }

  return (
    <AppPage
      title="Teacher Verification"
      intro="Verify your educator credentials to unlock the Verified Educator badge and faster content review."
      action={
        latestStatus ? (
          <Badge variant="outline" className={STATUS_STYLE[latestStatus]}>
            Status: {latestStatus.replace("_", " ")}
          </Badge>
        ) : undefined
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          title="Submit Credentials"
          intro="Provide your TSC number, academic qualifications, and an optional supporting document."
        >
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="tsc-number">TSC Number (optional)</Label>
              <Input
                id="tsc-number"
                placeholder="e.g. 123456"
                value={tscNumber}
                onChange={(e) => setTscNumber(e.target.value)}
                className="bg-background/60"
                maxLength={40}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="qualifications">Teaching Qualifications</Label>
              <Textarea
                id="qualifications"
                placeholder="e.g. B.Ed. Science (Mathematics & Physics), University of Nairobi"
                rows={3}
                value={qualifications}
                onChange={(e) => setQualifications(e.target.value)}
                className="bg-background/60"
                maxLength={1000}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="doc-file">Supporting Document (PDF or Image, optional)</Label>
              <label
                htmlFor="doc-file"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-background/40 px-4 py-6 text-center transition hover:border-primary/50"
              >
                <UploadCloud className="size-6 text-lilac" />
                <span className="text-sm font-medium">
                  {docFile ? docFile.name : "Choose credential document"}
                </span>
                <span className="text-xs text-muted-foreground">
                  Stored privately in verification-docs storage bucket
                </span>
                <input
                  id="doc-file"
                  type="file"
                  accept=".pdf,image/*"
                  className="sr-only"
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="notes">Additional Notes (optional)</Label>
              <Textarea
                id="notes"
                placeholder="Subjects and grades you currently teach."
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-background/60"
                maxLength={500}
              />
            </div>

            <div>
              <Button type="submit" variant="hero" disabled={submit.isPending || !configured}>
                <BadgeCheck className="mr-1.5 size-4" />
                {submit.isPending ? "Submitting…" : "Submit for Verification"}
              </Button>
              {!configured ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  Verification submission requires Supabase to be configured.
                </p>
              ) : null}
            </div>
          </form>
        </Panel>

        <Panel title="Verification History" intro="Review status updates from administrators.">
          {myVerifications.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No submissions yet"
              description="Once you submit your credentials, status changes and reviewer feedback will appear here."
            />
          ) : (
            <div className="grid gap-3">
              {myVerifications.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border bg-background/50 p-4 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {item.tsc_number ? `TSC #${item.tsc_number}` : "Credential Submission"}
                    </span>
                    <Badge variant="outline" className={STATUS_STYLE[item.status]}>
                      {item.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Submitted {new Date(item.created_at).toLocaleDateString()}
                  </p>
                  <p className="mt-2 text-muted-foreground">{item.qualifications}</p>
                  {item.reviewer_notes ? (
                    <div className="mt-3 rounded-lg border border-primary/25 bg-primary/10 px-3 py-2 text-xs">
                      <span className="font-semibold text-lilac">Reviewer note: </span>
                      {item.reviewer_notes}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </AppPage>
  );
}
