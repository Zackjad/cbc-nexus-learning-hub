import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Mail, Phone } from "lucide-react";

import { PageHero, Section } from "@/components/site/PageHero";
import { developerProfileQuery, INITIAL_DEVELOPER_PROFILE } from "@/lib/platform-queries";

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

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase() || "DZ";
}

function About() {
  const { data: developer = INITIAL_DEVELOPER_PROFILE } = useQuery(developerProfileQuery());
  const links = Array.isArray(developer.social_links) ? developer.social_links : [];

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

            {(developer.contact_email || developer.contact_phone || links.length > 0) ? (
              <div className="mt-5 flex flex-wrap gap-3 text-sm">
                {developer.contact_email ? (
                  <a
                    href={`mailto:${developer.contact_email}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/50 px-3 py-1.5 hover:border-primary/50"
                  >
                    <Mail className="size-3.5 text-lilac" /> {developer.contact_email}
                  </a>
                ) : null}
                {developer.contact_phone ? (
                  <a
                    href={`tel:${developer.contact_phone}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/50 px-3 py-1.5 hover:border-primary/50"
                  >
                    <Phone className="size-3.5 text-emerald-accent" /> {developer.contact_phone}
                  </a>
                ) : null}
                {links.map((link) => (
                  <a
                    key={`${link.label}-${link.url}`}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/50 px-3 py-1.5 hover:border-primary/50"
                  >
                    <ExternalLink className="size-3.5 text-cyan-accent" /> {link.label}
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </article>
      </Section>
    </>
  );
}
