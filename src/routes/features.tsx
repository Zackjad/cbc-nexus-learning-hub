import { createFileRoute } from "@tanstack/react-router";

import { PageHero, Section } from "@/components/site/PageHero";
import { features } from "@/lib/site-content";

export const Route = createFileRoute("/features")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Features — CBC NEXUS" },
      {
        name: "description",
        content:
          "Interactive lessons, NEXUS AI, a digital library, assessments, video lessons, career guidance and offline learning for CBC learners.",
      },
      { property: "og:title", content: "Features — CBC NEXUS" },
      {
        property: "og:description",
        content: "The seven learning tools that make up CBC NEXUS.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Features,
});

function Features() {
  return (
    <>
      <PageHero eyebrow="Features" title="Everything a CBC learner needs, in one place">
        Seven connected tools for students and teachers, designed around CBC learning areas,
        strands and learning outcomes.
      </PageHero>
      <Section>
        <div className="grid gap-6 md:grid-cols-2">
          {features.map((f) => (
            <article
              key={f.id}
              id={f.id}
              className="rounded-3xl border border-border bg-card p-7 target:border-accent-strong target:shadow-glow"
            >
              <span className="grid size-14 place-items-center rounded-2xl bg-gradient-brand shadow-glow">
                <f.icon className="size-7" aria-hidden />
              </span>
              <h2 className="mt-5 text-2xl font-bold">{f.title}</h2>
              <p className="mt-1 font-medium text-lilac">{f.short}</p>
              <p className="mt-3 text-muted-foreground">{f.body}</p>
            </article>
          ))}
        </div>
      </Section>
    </>
  );
}
