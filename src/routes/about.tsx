import { createFileRoute } from "@tanstack/react-router";

import { PageHero, Section } from "@/components/site/PageHero";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — CBC NEXUS" },
      {
        name: "description",
        content:
          "CBC NEXUS connects Kenyan students, teachers and schools through one digital learning platform. Founded and developed by Daemyn Zaccur.",
      },
      { property: "og:title", content: "About — CBC NEXUS" },
      {
        property: "og:description",
        content: "The vision behind CBC NEXUS and the developer who is building it.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: About,
});

const pillars = [
  "Digital learning",
  "CBC curriculum support",
  "Competency-based assessment",
  "AI-powered study assistance",
  "Digital educational resources",
  "Career guidance",
  "Teacher classroom management",
  "Learning communities",
  "Secure payments",
  "Offline learning",
];

function About() {
  return (
    <>
      <PageHero eyebrow="About" title="Learning, connected">
        CBC NEXUS is a complete digital learning ecosystem that connects students, teachers and
        educational institutions through modern technology.
      </PageHero>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Our vision</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              To make learning more accessible, interactive and personalised for Kenyan learners in
              Grades 6 to 12. CBC NEXUS is not simply a website containing learning materials: it
              is a place where students learn, teachers teach and assess, and administrators
              manage.
            </p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {pillars.map((p) => (
              <li key={p} className="rounded-2xl border border-border bg-card px-5 py-4 font-medium">
                {p}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section id="developer" className="!pt-0">
        <article className="mx-auto grid max-w-3xl gap-6 rounded-[2rem] border border-border bg-gradient-panel p-8 shadow-card sm:grid-cols-[auto_1fr] sm:p-10">
          <div
            aria-hidden
            className="grid size-24 place-items-center rounded-full bg-gradient-brand font-display text-3xl font-bold shadow-glow"
          >
            DZ
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-lilac">
              About the developer
            </p>
            <h2 className="mt-2 text-3xl font-bold">Daemyn Zaccur</h2>
            <p className="mt-1 font-medium">Founder and Developer of CBC NEXUS</p>
            <p className="mt-4 text-muted-foreground">
              A passionate technology enthusiast, dedicated to building innovative solutions
              through digital education and technology.
            </p>
          </div>
        </article>
      </Section>
    </>
  );
}
