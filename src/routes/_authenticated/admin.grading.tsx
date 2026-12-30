import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, Plus, Sliders, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import {
  academicDb,
  academicTermsQuery,
  gradingScalesQuery,
} from "@/lib/academic-queries";
import { appHead } from "@/lib/app-head";

export const Route = createFileRoute("/_authenticated/admin/grading")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Grading Scales & Terms",
      "Configure Kenyan CBC performance levels, score thresholds, and academic term dates.",
    ),
  component: AdminGradingPage,
});

function AdminGradingPage() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: scales = [] } = useQuery(gradingScalesQuery());
  const { data: terms = [] } = useQuery(academicTermsQuery());

  // Grading scale form
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [minPct, setMinPct] = useState("0");
  const [maxPct, setMaxPct] = useState("100");
  const [desc, setDesc] = useState("");

  // Academic term form
  const [termName, setTermName] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isCurrent, setIsCurrent] = useState(true);

  const addScale = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to save grading scales.");
      const { error } = await academicDb().from("grading_scales").upsert(
        {
          code: code.trim().toUpperCase(),
          label: label.trim(),
          min_pct: Number(minPct),
          max_pct: Number(maxPct),
          description: desc.trim() || null,
          is_active: true,
        },
        { onConflict: "code" },
      );
      if (error) throw new Error(error.message ?? "Could not save grading band.");
    },
    onSuccess: async () => {
      setCode("");
      setLabel("");
      setDesc("");
      await queryClient.invalidateQueries({ queryKey: ["grading-scales"] });
      toast.success("CBC grading scale saved");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const addTerm = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to create academic terms.");
      const { error } = await academicDb().from("academic_terms").insert({
        name: termName.trim(),
        academic_year: Number(year),
        start_date: startDate,
        end_date: endDate,
        is_current: isCurrent,
      });
      if (error) throw new Error(error.message ?? "Could not save academic term.");
    },
    onSuccess: async () => {
      setTermName("");
      setStartDate("");
      setEndDate("");
      await queryClient.invalidateQueries({ queryKey: ["academic-terms"] });
      toast.success("Academic term created");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteTerm = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await academicDb().from("academic_terms").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["academic-terms"] });
      toast.success("Term removed");
    },
  });

  function onScaleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || !label.trim()) {
      toast.error("Code and label are required.");
      return;
    }
    addScale.mutate();
  }

  function onTermSubmit(e: FormEvent) {
    e.preventDefault();
    if (!termName.trim() || !startDate || !endDate) {
      toast.error("Term name, start date, and end date are required.");
      return;
    }
    addTerm.mutate();
  }

  return (
    <AppPage
      title="Grading Scales & Academic Terms"
      intro="Keep CBC performance levels and school calendar terms configurable as official requirements evolve."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="CBC Grading Scale" subtitle="Configurable thresholds used by Results, Report Cards, and Analytics.">
          <form onSubmit={onScaleSubmit} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Code (e.g. EE, ME, AE, BE)"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="bg-background/60"
              />
              <Input
                placeholder="Label (e.g. Exceeding Expectations)"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="bg-background/60"
              />
              <Input
                type="number"
                placeholder="Min %"
                value={minPct}
                onChange={(e) => setMinPct(e.target.value)}
                className="bg-background/60 tabular-nums"
              />
              <Input
                type="number"
                placeholder="Max %"
                value={maxPct}
                onChange={(e) => setMaxPct(e.target.value)}
                className="bg-background/60 tabular-nums"
              />
            </div>
            <Input
              placeholder="Competency description"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="bg-background/60"
            />
            <div>
              <Button type="submit" variant="hero" disabled={!configured || addScale.isPending}>
                <Sliders className="mr-1.5 size-4" /> Save Grading Band
              </Button>
            </div>
          </form>

          <div className="mt-5 grid gap-2.5">
            {scales.map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-background/50 px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    {s.code} · {s.label}
                  </span>
                  <Badge variant="secondary" className="tabular-nums">
                    {s.min_pct}% – {s.max_pct}%
                  </Badge>
                </div>
                {s.description ? <p className="mt-1 text-xs text-muted-foreground">{s.description}</p> : null}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Academic Terms & Calendar" subtitle="Configure active terms for timetables, attendance, and report cards.">
          <form onSubmit={onTermSubmit} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="e.g. Term 1"
                value={termName}
                onChange={(e) => setTermName(e.target.value)}
                className="bg-background/60"
              />
              <Input
                type="number"
                placeholder="Year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="bg-background/60 tabular-nums"
              />
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-background/60"
              />
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={isCurrent} onCheckedChange={setIsCurrent} /> Set as current active term
            </label>
            <div>
              <Button type="submit" variant="hero" disabled={!configured || addTerm.isPending}>
                <Plus className="mr-1.5 size-4" /> Add Academic Term
              </Button>
            </div>
          </form>

          <div className="mt-5 grid gap-2.5">
            {terms.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No academic terms configured"
                description="Add Term 1, Term 2, and Term 3 dates above to tag attendance, exams, and report cards."
              />
            ) : (
              terms.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">
                        {t.name} ({t.academic_year})
                      </span>
                      {t.is_current ? <Badge variant="secondary">Current</Badge> : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t.start_date} → {t.end_date}
                    </p>
                  </div>
                  <Button size="icon" variant="ghost" onClick={() => deleteTerm.mutate(t.id)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>
    </AppPage>
  );
}
