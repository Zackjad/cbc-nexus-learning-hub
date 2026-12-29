import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Briefcase, Compass, GraduationCap, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { appHead } from "@/lib/app-head";
import { careerPathwaysQuery, type CareerPathway } from "@/lib/platform-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/careers")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Career & Pathway Guidance",
      "Explore Kenyan CBC Senior School pathways, subject combinations, and career routes.",
    ),
  component: CareersPage,
});

const PATHWAYS: Array<{
  key: "all" | CareerPathway["pathway_name"];
  label: string;
  focus: string;
  accent: string;
}> = [
  {
    key: "all",
    label: "All Pathways",
    focus: "Compare STEM, Social Sciences, and Arts & Sports Science.",
    accent: "text-foreground",
  },
  {
    key: "STEM",
    label: "STEM",
    focus: "Pure Sciences, Applied Sciences, Technical Studies, and Engineering.",
    accent: "text-cyan-accent",
  },
  {
    key: "Social Sciences",
    label: "Social Sciences",
    focus: "Languages & Literature, Humanities, Business, and Law.",
    accent: "text-lilac",
  },
  {
    key: "Arts and Sports Science",
    label: "Arts and Sports Science",
    focus: "Performing Arts, Visual Arts, Media, and Sports Science.",
    accent: "text-amber-accent",
  },
];

function CareersPage() {
  const [selectedPathway, setSelectedPathway] = useState<"all" | CareerPathway["pathway_name"]>("all");
  const { data: pathways = [], isLoading } = useQuery(careerPathwaysQuery());

  const filtered = useMemo(() => {
    if (selectedPathway === "all") return pathways;
    return pathways.filter((p) => p.pathway_name === selectedPathway);
  }, [pathways, selectedPathway]);

  return (
    <AppPage
      title="Career & Pathway Guidance"
      intro="Map your CBC Senior School pathway (Grades 10–12) to subjects, skills, and future training routes."
      action={
        <Button asChild variant="hero" size="sm">
          <Link to="/nexus-ai">
            <Sparkles className="mr-1.5 size-4" /> Ask NEXUS AI
          </Link>
        </Button>
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        {PATHWAYS.filter((p) => p.key !== "all").map((p) => {
          const count = pathways.filter((row) => row.pathway_name === p.key).length;
          const active = selectedPathway === p.key;
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => setSelectedPathway(active ? "all" : p.key)}
              className={cn(
                "rounded-2xl border bg-gradient-panel p-5 text-left transition-all hover:border-primary/40",
                active ? "border-primary/60 shadow-glow" : "border-border",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn("font-display text-lg font-semibold", p.accent)}>{p.label}</span>
                <Badge variant="secondary" className="tabular-nums">
                  {count} {count === 1 ? "route" : "routes"}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{p.focus}</p>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PATHWAYS.map((p) => (
          <Button
            key={p.key}
            size="sm"
            variant={selectedPathway === p.key ? "hero" : "outline"}
            onClick={() => setSelectedPathway(p.key)}
          >
            {p.label}
          </Button>
        ))}
      </div>

      <Panel
        title="Pathway & Career Directory"
        intro="Published career profiles linked to Kenyan CBC subject combinations."
      >
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading career pathways…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No career pathways published yet"
            description="Once your administrator populates career_pathways in Supabase, subject-to-career mappings will appear here automatically. You can also explore pathway questions right now with NEXUS AI."
            action={
              <Button asChild variant="outline" size="sm">
                <Link to="/nexus-ai">Explore pathways with NEXUS AI</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-background/50 p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <Badge variant="outline" className="border-primary/40 text-lilac">
                      {item.pathway_name}
                    </Badge>
                    <Briefcase className="size-4 text-muted-foreground" />
                  </div>
                  <h3 className="mt-3 font-display text-lg font-semibold">{item.career_title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{item.summary}</p>

                  {item.required_subjects.length > 0 ? (
                    <div className="mt-4">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Recommended subjects
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.required_subjects.map((sub) => (
                          <Badge key={sub} variant="secondary" className="font-normal">
                            {sub}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {item.key_skills.length > 0 ? (
                    <div className="mt-3">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Key competencies
                      </p>
                      <p className="mt-1 text-sm text-foreground/90">{item.key_skills.join(" · ")}</p>
                    </div>
                  ) : null}
                </div>

                {item.training_routes ? (
                  <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
                    <GraduationCap className="mt-0.5 size-4 shrink-0 text-cyan-accent" />
                    <span>{item.training_routes}</span>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </Panel>
    </AppPage>
  );
}
