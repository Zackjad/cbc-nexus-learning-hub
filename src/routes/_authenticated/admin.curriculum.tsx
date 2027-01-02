import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Plus, Save, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { CAREER_TRACKS, type SeniorPathwayName } from "@/lib/career-pathways";
import {
  careerPathwaysQuery,
  curriculumSubjectsQuery,
  dynamicDb,
  type CareerPathway,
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
  const { data: careerRecords = [] } = useQuery(careerPathwaysQuery());

  const [gradeFilter, setGradeFilter] = useState<string>("all");
  const [grade, setGrade] = useState<string>("10");
  const [name, setName] = useState("");
  const [learningArea, setLearningArea] = useState("");
  const [pathway, setPathway] = useState<NonNullable<CurriculumSubject["pathway"]>>("Core");
  const [selectedCareerTrackId, setSelectedCareerTrackId] = useState(CAREER_TRACKS[0]!.id);
  const selectedCareerTrack =
    CAREER_TRACKS.find((track) => track.id === selectedCareerTrackId) ?? CAREER_TRACKS[0]!;
  const savedCareerTrack = careerRecords.find(
    (record) => record.id === selectedCareerTrack.databaseId,
  );
  const [careerPathway, setCareerPathway] = useState<SeniorPathwayName>(
    selectedCareerTrack.pathway,
  );
  const [careerTitle, setCareerTitle] = useState(selectedCareerTrack.name);
  const [careerSummary, setCareerSummary] = useState(selectedCareerTrack.summary);
  const [subjectCombinations, setSubjectCombinations] = useState(
    selectedCareerTrack.subjectCombinations.join("\n"),
  );
  const [careerOpportunities, setCareerOpportunities] = useState(
    selectedCareerTrack.careers.join("\n"),
  );
  const [trainingCourses, setTrainingCourses] = useState(selectedCareerTrack.courses.join("\n"));

  const loadCareerDraft = useCallback(
    (record: CareerPathway | null | undefined = savedCareerTrack) => {
    const source = record === null ? undefined : record;
    setCareerPathway(source?.pathway_name ?? selectedCareerTrack.pathway);
    setCareerTitle(source?.career_title ?? selectedCareerTrack.name);
    setCareerSummary(source?.summary ?? selectedCareerTrack.summary);
    setSubjectCombinations(
      (
        source?.required_subjects.length
          ? source.required_subjects
          : selectedCareerTrack.subjectCombinations
      ).join("\n"),
    );
    setCareerOpportunities(
      (source?.key_skills.length ? source.key_skills : selectedCareerTrack.careers).join("\n"),
    );
    setTrainingCourses(
      (source?.training_routes
        ?.split(/\r?\n/)
        .map((course) => course.trim())
        .filter(Boolean) ?? selectedCareerTrack.courses
      ).join("\n"),
    );
    },
    [savedCareerTrack, selectedCareerTrack],
  );

  useEffect(() => {
    loadCareerDraft();
  }, [loadCareerDraft]);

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

  const saveCareerTrack = useMutation({
    mutationFn: async () => {
      if (!configured) throw new Error("Connect Supabase to save career pathway updates.");
      const entries = (value: string) =>
        value
          .split(/\r?\n/)
          .map((entry) => entry.trim())
          .filter(Boolean);
      const requiredSubjects = entries(subjectCombinations);
      const careers = entries(careerOpportunities);
      const courses = entries(trainingCourses);

      if (!careerTitle.trim() || !careerSummary.trim()) {
        throw new Error("Track name and summary are required.");
      }
      if (!requiredSubjects.length || !careers.length || !courses.length) {
        throw new Error("Add at least one subject combination, career, and course.");
      }

      const { error } = await dynamicDb()
        .from("career_pathways")
        .upsert(
          {
            id: selectedCareerTrack.databaseId,
            pathway_name: careerPathway,
            career_title: careerTitle.trim(),
            summary: careerSummary.trim(),
            required_subjects: requiredSubjects,
            key_skills: careers,
            training_routes: courses.join("\n"),
          },
          { onConflict: "id" },
        );
      if (error) throw new Error(error.message ?? "Could not save career pathway.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["career-pathways"] });
      toast.success(`${careerTitle.trim()} pathway updated`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !learningArea.trim()) {
      toast.error("Subject name and learning area are required.");
      return;
    }
    addSubject.mutate();
  }

  function onCareerSubmit(event: FormEvent) {
    event.preventDefault();
    saveCareerTrack.mutate();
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

      <Panel
        title="Senior School Career Pathways"
        intro="Edit the pathway tracks shown on Career Guidance. Enter one subject combination, career, or course per line."
      >
        <form onSubmit={onCareerSubmit} className="grid gap-5 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,3fr)]">
          <div className="grid content-start gap-4">
            <div className="grid gap-2">
              <Label htmlFor="career-track">Track to edit</Label>
              <Select value={selectedCareerTrackId} onValueChange={setSelectedCareerTrackId}>
                <SelectTrigger id="career-track" className="bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CAREER_TRACKS.map((track) => (
                    <SelectItem key={track.id} value={track.id}>
                      {track.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border border-border bg-background/40 p-3 text-xs leading-relaxed text-muted-foreground">
              {savedCareerTrack
                ? "This track has saved admin content. Changes here update the public career guide."
                : "This track is currently using the supplied CBC guide defaults. Save to publish an editable copy."}
            </div>
            {!configured ? (
              <p className="text-xs text-amber-200">
                Connect Supabase to save pathway updates. The public guide will keep showing its built-in defaults.
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="career-pathway">Pathway</Label>
              <Select
                value={careerPathway}
                onValueChange={(value) => setCareerPathway(value as SeniorPathwayName)}
              >
                <SelectTrigger id="career-pathway" className="bg-background/60">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STEM">STEM</SelectItem>
                  <SelectItem value="Social Sciences">Social Sciences</SelectItem>
                  <SelectItem value="Arts and Sports Science">Arts and Sports Science</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="career-title">Track name</Label>
              <Input
                id="career-title"
                value={careerTitle}
                onChange={(event) => setCareerTitle(event.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="career-summary">Track summary</Label>
              <Textarea
                id="career-summary"
                rows={2}
                value={careerSummary}
                onChange={(event) => setCareerSummary(event.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="career-subject-combinations">Subject combinations</Label>
              <Textarea
                id="career-subject-combinations"
                rows={8}
                value={subjectCombinations}
                onChange={(event) => setSubjectCombinations(event.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="career-opportunities">Career opportunities</Label>
              <Textarea
                id="career-opportunities"
                rows={8}
                value={careerOpportunities}
                onChange={(event) => setCareerOpportunities(event.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="career-courses">University / TVET courses</Label>
              <Textarea
                id="career-courses"
                rows={6}
                value={trainingCourses}
                onChange={(event) => setTrainingCourses(event.target.value)}
                className="bg-background/60"
              />
            </div>
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              <Button
                type="submit"
                variant="hero"
                disabled={!configured || saveCareerTrack.isPending}
              >
                <Save className="mr-1.5 size-4" />
                {saveCareerTrack.isPending ? "Saving…" : "Save pathway updates"}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={saveCareerTrack.isPending}
                onClick={() => loadCareerDraft(null)}
              >
                Restore supplied guide defaults
              </Button>
            </div>
          </div>
        </form>
      </Panel>
    </AppPage>
  );
}
