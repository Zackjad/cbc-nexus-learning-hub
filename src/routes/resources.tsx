import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHero, Section } from "@/components/site/PageHero";
import { Button } from "@/components/ui/button";
import { features } from "@/lib/site-content";

export const Route = createFileRoute("/resources")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Resources — CBC NEXUS" },
      {
        name: "description",
        content:
          "The CBC NEXUS digital library, video lessons and career guidance across the STEM, Social Sciences, and Arts and Sports Science pathways.",
      },
      { property: "og:title", content: "Resources — CBC NEXUS" },
      {
        property: "og:description",
        content: "Library, video lessons and CBC career pathways.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Resources,
});

const subjects = ["Mathematics", "Science", "English", "Kiswahili", "Social Studies"];

const pathways = [
  { name: "STEM", text: "Science, Technology, Engineering and Mathematics." },
  { name: "Social Sciences", text: "Humanities, languages and social sciences." },
  { name: "Arts and Sports Science", text: "Creative arts, performance and sporting development." },
];

function Resources() {
  const byId = (id: string) => features.find((f) => f.id === id);
  const library = byId("library");
  const video = byId("video");

  return (
    <>
      <PageHero eyebrow="Resources" title="Materials to learn from, paths to aim for">
        Library materials and videos will appear here as teachers upload them and administrators
        approve them.
      </PageHero>

      <Section id="library">
        <h2 className="text-3xl font-bold">Digital Library</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">{library?.body}</p>
        <ul className="mt-6 flex flex-wrap gap-3">
          {subjects.map((s) => (
            <li key={s} className="rounded-full border border-border bg-card px-5 py-2 text-sm font-medium">
              {s}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="video" className="!pt-0">
        <h2 className="text-3xl font-bold">Video Lessons</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">{video?.body}</p>
      </Section>

      <Section id="careers" className="!pt-0">
        <h2 className="text-3xl font-bold">Plan Your Future</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Career guidance informs your choices; it never limits them. Explore the three CBC senior
          school pathways.
        </p>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {pathways.map((p) => (
            <article key={p.name} className="rounded-3xl border border-border bg-gradient-panel p-7 shadow-card">
              <h3 className="text-xl font-bold">{p.name}</h3>
              <p className="mt-2 text-muted-foreground">{p.text}</p>
            </article>
          ))}
        </div>
        <Button asChild variant="hero" size="xl" className="mt-10">
          <Link to="/register">Start Learning Free</Link>
        </Button>
      </Section>
    </>
  );
}
