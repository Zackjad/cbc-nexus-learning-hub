import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { PageHero, Section } from "@/components/site/PageHero";
import { SupportLinksRow } from "@/components/site/SocialLinks";
import { developerProfileQuery, INITIAL_DEVELOPER_PROFILE } from "@/lib/platform-queries";

export const Route = createFileRoute("/about")({
  staticData: { sitemap: true },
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

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase() || "DZ";
}

function About() {
  const { data: developer = INITIAL_DEVELOPER_PROFILE } = useQuery(developerProfileQuery());

  return (
    <>
      <PageHero eyebrow="About" title="Learning, connected">
        {developer.description}
      </PageHero>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="grid content-start gap-6">
            <div>
              <h2 className="text-3xl font-bold">Our vision</h2>
              <p className="mt-3 text-lg text-muted-foreground">{developer.vision}</p>
            </div>
            <div>
              <h2 className="text-2xl font-bold">Our mission</h2>
              <p className="mt-2 text-muted-foreground">{developer.mission}</p>
            </div>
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
          {developer.avatar_url ? (
            <img
              src={developer.avatar_url}
              alt={developer.name}
              className="size-24 rounded-full border border-border object-cover shadow-glow"
            />
          ) : (
            <div
              aria-hidden
              className="grid size-24 place-items-center rounded-full bg-gradient-brand font-display text-3xl font-bold shadow-glow"
            >
              {initials(developer.name)}
            </div>
          )}
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-lilac">
              About the developer
            </p>
            <h2 className="mt-2 text-3xl font-bold">{developer.name}</h2>
            <p className="mt-1 font-medium">{developer.role_title}</p>
            <p className="mt-3 text-sm text-cyan-accent">{developer.intro}</p>
            <p className="mt-3 text-muted-foreground">{developer.bio}</p>

            <SupportLinksRow profile={developer} className="mt-5" />
          </div>
        </article>
      </Section>
    </>
  );
}
