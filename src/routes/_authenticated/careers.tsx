import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Cpu,
  GraduationCap,
  Palette,
  Scale,
  Search,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";

import { AppPage, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { appHead } from "@/lib/app-head";
import {
  CAREER_PATHWAYS,
  CAREER_TRACKS,
  MANDATORY_CORE_SUBJECTS,
  type CareerTrack,
  type SeniorPathwayName,
} from "@/lib/career-pathways";
import { careerPathwaysQuery, type CareerPathway } from "@/lib/platform-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/careers")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Career & Pathway Guidance",
      "Explore Kenyan CBC Senior School pathways, subject combinations, careers, and university or TVET courses.",
    ),
  component: CareersPage,
});

type PathwayFilter = "all" | SeniorPathwayName;

const PATHWAY_TONES: Record<
  SeniorPathwayName,
  { icon: LucideIcon; text: string; border: string; surface: string }
> = {
  STEM: {
    icon: Cpu,
    text: "text-cyan-accent",
    border: "border-cyan-accent/35",
    surface: "bg-cyan-accent/10",
  },
  "Social Sciences": {
    icon: Scale,
    text: "text-lilac",
    border: "border-lilac/35",
    surface: "bg-lilac/10",
  },
  "Arts and Sports Science": {
    icon: Palette,
    text: "text-amber-accent",
    border: "border-amber-accent/35",
    surface: "bg-amber-accent/10",
  },
};

const FILTERS: { value: PathwayFilter; label: string }[] = [
  { value: "all", label: "All Pathways" },
  ...CAREER_PATHWAYS.map((pathway) => ({
    value: pathway.name,
    label: pathway.name,
  })),
];

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function trackMatches(track: CareerTrack, query: string) {
  if (!query) return true;
  return normalize(
    [
      track.pathway,
      track.name,
      ...track.subjectCombinations,
      ...track.careers,
      ...track.courses,
    ].join(" "),
  ).includes(query);
}

function profileMatches(profile: CareerPathway, query: string) {
  if (!query) return true;
  return normalize(
    [
      profile.pathway_name,
      profile.career_title,
      profile.summary,
      ...profile.required_subjects,
      ...profile.key_skills,
      profile.training_routes ?? "",
    ].join(" "),
  ).includes(query);
}

function CareersPage() {
  const [selectedPathway, setSelectedPathway] = useState<PathwayFilter>("all");
  const [selectedTrackId, setSelectedTrackId] = useState(CAREER_TRACKS[0]!.id);
  const [search, setSearch] = useState("");
  const { data: publishedProfiles = [], isLoading } = useQuery(careerPathwaysQuery());
  const query = normalize(search);
  const managedTracks = useMemo(
    () =>
      CAREER_TRACKS.map((track) => {
        const saved = publishedProfiles.find((profile) => profile.id === track.databaseId);
        if (!saved) return track;
        const courses =
          saved.training_routes
            ?.split(/\r?\n/)
            .map((course) => course.trim())
            .filter(Boolean) ?? [];
        return {
          ...track,
          pathway: saved.pathway_name,
          name: saved.career_title,
          summary: saved.summary,
          subjectCombinations: saved.required_subjects.length
            ? saved.required_subjects
            : track.subjectCombinations,
          careers: saved.key_skills.length ? saved.key_skills : track.careers,
          courses: courses.length ? courses : track.courses,
        };
      }),
    [publishedProfiles],
  );

  const filteredTracks = useMemo(
    () =>
      managedTracks.filter(
        (track) =>
          (selectedPathway === "all" || track.pathway === selectedPathway) &&
          trackMatches(track, query),
      ),
    [managedTracks, query, selectedPathway],
  );
  const selectedTrack =
    filteredTracks.find((track) => track.id === selectedTrackId) ?? filteredTracks[0] ?? null;

  const knownCareers = useMemo(
    () => new Set(managedTracks.flatMap((track) => track.careers.map(normalize))),
    [managedTracks],
  );
  const managedTrackRecordIds = useMemo(
    () => new Set(CAREER_TRACKS.map((track) => track.databaseId)),
    [],
  );
  const filteredPublishedProfiles = useMemo(
    () =>
      publishedProfiles.filter(
        (profile) =>
          !managedTrackRecordIds.has(profile.id) &&
          !knownCareers.has(normalize(profile.career_title)) &&
          (selectedPathway === "all" || profile.pathway_name === selectedPathway) &&
          profileMatches(profile, query),
      ),
    [knownCareers, managedTrackRecordIds, publishedProfiles, query, selectedPathway],
  );

  return (
    <AppPage
      title="Career & Pathway Guidance"
      intro="Explore Kenya’s CBC Senior School pathways, subject combinations, and future training routes for Grades 10–12."
      maxWidth="max-w-[1600px]"
      action={
        <Button asChild variant="hero" size="sm">
          <Link to="/nexus-ai">
            <Sparkles className="mr-1.5 size-4" /> Ask NEXUS AI
          </Link>
        </Button>
      }
    >
      <div className="grid gap-3 rounded-2xl border border-border bg-card/70 p-4 sm:grid-cols-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Education level
          </p>
          <p className="mt-1 text-sm font-medium">Senior School · Grades 10–12</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Structure
          </p>
          <p className="mt-1 text-sm font-medium">3 core pathways · 7 specialized tracks</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Grade 12 assessment
          </p>
          <p className="mt-1 text-sm font-medium">60% school-based · 40% national</p>
        </div>
        <div className="border-t border-border/80 pt-3 sm:col-span-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Mandatory core subjects · all pathways
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {MANDATORY_CORE_SUBJECTS.map((subject) => (
              <Badge key={subject} variant="outline" className="bg-background/50 font-normal">
                {subject}
              </Badge>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {CAREER_PATHWAYS.map((pathway) => {
          const tone = PATHWAY_TONES[pathway.name];
          const Icon = tone.icon;
          const count = managedTracks.filter((track) => track.pathway === pathway.name).length;
          const active = selectedPathway === pathway.name;

          return (
            <button
              key={pathway.name}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedPathway(active ? "all" : pathway.name)}
              className={cn(
                "rounded-2xl border p-5 text-left transition-all hover:-translate-y-0.5",
                tone.border,
                tone.surface,
                active ? "shadow-glow" : "hover:shadow-card",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Icon className={cn("size-5", tone.text)} aria-hidden />
                  <span className={cn("font-display text-lg font-semibold", tone.text)}>
                    {pathway.name}
                  </span>
                </span>
                <Badge variant="secondary" className="shrink-0 tabular-nums">
                  {count} {count === 1 ? "track" : "tracks"}
                </Badge>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {pathway.description}
              </p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div role="group" aria-label="Filter by pathway" className="flex flex-wrap gap-2">
          {FILTERS.map((filter) => (
            <Button
              key={filter.value}
              type="button"
              size="sm"
              variant={selectedPathway === filter.value ? "hero" : "outline"}
              className="rounded-full"
              aria-pressed={selectedPathway === filter.value}
              onClick={() => setSelectedPathway(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>
        <div className="relative w-full xl:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search careers or subjects…"
            aria-label="Search careers, subject combinations, or courses"
            className="rounded-xl bg-card/80 pl-9"
          />
        </div>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <Panel
          title="Pathway & Career Directory"
          intro="Explore the seven tracks, their subject combinations, career opportunities, and related courses."
          className="min-w-0"
        >
          {filteredTracks.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
              {filteredTracks.map((track) => {
                const tone = PATHWAY_TONES[track.pathway];
                const selected = selectedTrack?.id === track.id;

                return (
                  <button
                    key={track.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedTrackId(track.id)}
                    className={cn(
                      "flex min-w-0 flex-col rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40",
                      selected
                        ? "border-accent-strong/70 bg-primary/10 shadow-glow"
                        : "border-border bg-background/45",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="outline" className={cn(tone.border, tone.text)}>
                        {track.pathway}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {track.subjectCombinations.length} combinations
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-base font-semibold">{track.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {track.summary}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {track.subjectCombinations[0]?.split(", ").map((subject) => (
                        <Badge
                          key={subject}
                          variant="secondary"
                          className="max-w-full truncate font-normal"
                        >
                          {subject}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {track.careers.slice(0, 3).join(" · ")}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-cyan-accent">
                      View full route <ArrowRight className="size-3.5" aria-hidden />
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border bg-background/40 px-4 py-8 text-center">
              <Search className="mx-auto size-6 text-muted-foreground" aria-hidden />
              <p className="mt-2 text-sm font-medium">No matching pathways found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try another subject, career, course, or pathway.
              </p>
            </div>
          )}

          {filteredPublishedProfiles.length > 0 ? (
            <div className="mt-5 border-t border-border/80 pt-4">
              <h3 className="mb-3 text-sm font-semibold">Additional published career profiles</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {filteredPublishedProfiles.map((profile) => (
                  <article
                    key={profile.id}
                    className="rounded-xl border border-border bg-background/45 p-4"
                  >
                    <Badge variant="outline" className="border-primary/40 text-lilac">
                      {profile.pathway_name}
                    </Badge>
                    <h4 className="mt-2 font-semibold">{profile.career_title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {profile.summary}
                    </p>
                    {profile.required_subjects.length > 0 ? (
                      <p className="mt-2 text-xs text-foreground/80">
                        Subjects: {profile.required_subjects.join(" · ")}
                      </p>
                    ) : null}
                    {profile.training_routes ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Courses: {profile.training_routes}
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            </div>
          ) : null}
          {isLoading ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Checking for additional published career profiles…
            </p>
          ) : null}
        </Panel>

        <aside
          aria-label="Selected career pathway details"
          className="rounded-2xl border border-border bg-card/90 p-5 shadow-card xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto"
        >
          {selectedTrack ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={cn("text-xs font-medium", PATHWAY_TONES[selectedTrack.pathway].text)}>
                    {selectedTrack.pathway}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold leading-snug">{selectedTrack.name}</h2>
                </div>
                <BookOpen
                  className={cn("mt-1 size-5 shrink-0", PATHWAY_TONES[selectedTrack.pathway].text)}
                  aria-hidden
                />
              </div>

              <section className="mt-5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Recommended subject combinations
                </h3>
                <ol className="mt-2 grid gap-2">
                  {selectedTrack.subjectCombinations.map((combination, index) => (
                    <li
                      key={combination}
                      className="flex gap-2 rounded-lg border border-border/70 bg-background/45 px-3 py-2 text-xs leading-relaxed"
                    >
                      <span className="shrink-0 font-semibold text-lilac">{index + 1}.</span>
                      <span>{combination}</span>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="mt-5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Career opportunities
                </h3>
                <ul className="mt-2 grid gap-2">
                  {selectedTrack.careers.map((career) => (
                    <li key={career} className="flex items-start gap-2 text-sm">
                      <Briefcase
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <span>{career}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="mt-5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Related university / TVET courses
                </h3>
                <ul className="mt-2 grid gap-2">
                  {selectedTrack.courses.map((course) => (
                    <li key={course} className="flex items-start gap-2 text-sm">
                      <GraduationCap
                        className="mt-0.5 size-4 shrink-0 text-cyan-accent"
                        aria-hidden
                      />
                      <span>{course}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                Course names and entry requirements can change. Confirm current requirements with
                the relevant university or TVET institution.
              </p>
              <Button asChild variant="hero" className="mt-5 w-full">
                <Link to="/nexus-ai">
                  <Sparkles className="mr-1.5 size-4" />
                  Ask NEXUS AI about this pathway
                </Link>
              </Button>
            </>
          ) : (
            <div className="py-8 text-center">
              <BookOpen className="mx-auto size-6 text-muted-foreground" aria-hidden />
              <p className="mt-2 text-sm font-medium">Select a pathway to see details</p>
            </div>
          )}
        </aside>
      </div>
    </AppPage>
  );
}
