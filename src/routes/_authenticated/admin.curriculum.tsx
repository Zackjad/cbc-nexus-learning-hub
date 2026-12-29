import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Plus, Trash2 } from "lucide-react";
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
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import {
  curriculumSubjectsQuery,
  dynamicDb,
  type CurriculumSubject,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/curriculum")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Curriculum Management",
      "Configure Grades 6–12 CBC subjects, learning areas, and Senior School pathways.",
    ),
  component: AdminCurriculumPage,
});

function AdminCurriculumPage() {
  const configured = isSupabaseConfigured();
  const queryClient = useQueryClient();
  const { data: subjects = [], isLoading } = useQuery(curriculumSubjectsQuery());

  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [grade, setGrade] = useState<string>("10");
  const [name, setName] = useState("");
  const [learningArea, setLearningArea] = useState("");
  const [pathway, setPathway] = useState<NonNullable<CurriculumSubject["pathway"]>>("Core");

  const addSubject = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to add curriculum subjects.");
      const { error } = await dynamicDb().from("curriculum_subjects").insert({
        grade: Number(grade),
        name: name.trim(),
        learning_area: learningArea.trim(),
        pathway,
      });
      if (error) throw new Error(error.message ?? "Could not add subject.");
    },
    onSuccess: async () => {
      setName("");
      setLearningArea("");
      await queryClient.invalidateQueries({ queryKey: ["curriculum-subjects"] });
      toast.success("Curriculum subject added");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteSubject = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await dynamicDb().from("curriculum_subjects").delete().eq("id", id);
      if (error) throw new Error(error.message ?? "Could not delete subject.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["curriculum-subjects"] });
      toast.success("Subject removed");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !learningArea.trim()) {
      toast.error("Subject name and learning area are required.");
      return;
    }
    addSubject.mutate();
  }

  const visible =
    gradeFilter === "all"
      ? subjects
      : subjects.filter((s) => String(s.grade) === gradeFilter);

  return (
    <AppPage
      title="Curriculum Management"
      intro="Organize Kenyan CBC subjects and Senior School pathways across Grades 6 to 12."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Panel title="Add Subject / Learning Area">
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="curr-grade">Grade</Label>
              <Select value={grade} onValueChange={setGrade}>
                <SelectTrigger id="curr-grade" className="bg-background/60">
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
            <div className="grid gap-2">
              <Label htmlFor="curr-name">Subject Name</Label>
              <Input
                id="curr-name"
                placeholder="e.g. Physics"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="curr-area">Learning Area</Label>
              <Input
                id="curr-area"
                placeholder="e.g. Pure Sciences"
                value={learningArea}
                onChange={(e) => setLearningArea(e.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="curr-pathway">Pathway</Label>
              <Select
                value={pathway}
                onValueChange={(v) => setPathway(v as NonNullable<CurriculumSubject["pathway"]>)}
              >
                <SelectTrigger id="curr-pathway" className="bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Core">Core</SelectItem>
                  <SelectItem value="STEM">STEM</SelectItem>
                  <SelectItem value="Social Sciences">Social Sciences</SelectItem>
                  <SelectItem value="Arts and Sports Science">Arts and Sports Science</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" variant="hero" disabled={!configured || addSubject.isPending}>
              <Plus className="mr-1.5 size-4" />
              {addSubject.isPending ? "Adding…" : "Add Subject"}
            </Button>
          </form>
        </Panel>

        <Panel
          title="Registered Subjects"
          action={
            <Select value={gradeFilter} onValueChange={setGradeFilter}>
              <SelectTrigger className="w-36 bg-background/60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Grades</SelectItem>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={String(g)}>
                    Grade {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        >
          {isLoading ? (
            <p className="py-6 text-sm text-muted-foreground">Loading subjects…</p>
          ) : visible.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No curriculum subjects configured"
              description="Add subjects for Grades 6–12 using the form on the left."
            />
          ) : (
            <div className="grid gap-2.5">
              {visible.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      Grade {s.grade} · {s.name}
                    </p>
                    <p className="text-xs text-muted-foreground">{s.learning_area}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.pathway ? <Badge variant="secondary">{s.pathway}</Badge> : null}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${s.name}`}
                      disabled={!configured || deleteSubject.isPending}
                      onClick={() => deleteSubject.mutate(s.id)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </AppPage>
  );
}
