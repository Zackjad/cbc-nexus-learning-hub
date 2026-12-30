import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { Faq } from "@/components/site/Faq";
import { PageHero, Section } from "@/components/site/PageHero";
import { SupportLinksRow } from "@/components/site/SocialLinks";
import { developerProfileQuery, INITIAL_DEVELOPER_PROFILE } from "@/lib/platform-queries";

export const Route = createFileRoute("/contact")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Contact and Support — CBC NEXUS" },
      {
        name: "description",
        content:
          "Reach CBC NEXUS support by email, Instagram, or other official channels and find answers to common questions.",
      },
      { property: "og:title", content: "Contact and Support — CBC NEXUS" },
      { property: "og:description", content: "Official CBC NEXUS support contacts and FAQ." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { data: profile = INITIAL_DEVELOPER_PROFILE } = useQuery(developerProfileQuery());
  const hasContacts = Boolean(
    profile.contact_email?.trim() ||
      profile.contact_phone?.trim() ||
      (Array.isArray(profile.social_links) && profile.social_links.length > 0),
  );

  return (
    <>
      <PageHero eyebrow="Contact and support" title="How can we help?">
        Reach our team directly through the official contact and social channels below, or browse
        answers to the most common questions.
      </PageHero>

      <Section className="!pb-0">
        <div className="mx-auto max-w-3xl rounded-3xl border border-border bg-gradient-panel p-7 shadow-card sm:p-8">
          <h2 className="text-xl font-bold">Official support channels</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Managed by the CBC NEXUS administrator.
          </p>
          {hasContacts ? (
            <SupportLinksRow profile={profile} className="mt-5" />
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Official email, Instagram, and support links can be added anytime by an administrator
              under Admin &gt; About &amp; Developer.
            </p>
          )}
        </div>
      </Section>

      <Section>
        <h2 className="text-center text-3xl font-bold">Frequently asked questions</h2>
        <div className="mt-10">
          <Faq />
        </div>
      </Section>
    </>
  );
}
