import { createFileRoute } from "@tanstack/react-router";

import { Faq } from "@/components/site/Faq";
import { PageHero, Section } from "@/components/site/PageHero";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact and Support — CBC NEXUS" },
      {
        name: "description",
        content: "Answers to common questions about CBC NEXUS accounts, learning materials, NEXUS AI and payments.",
      },
      { property: "og:title", content: "Contact and Support — CBC NEXUS" },
      { property: "og:description", content: "Common questions about CBC NEXUS, answered." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contact,
});

function Contact() {
  return (
    <>
      <PageHero eyebrow="Contact and support" title="How can we help?">
        The message form and official support contacts will be added here before launch. Until
        then, the answers below cover the most common questions.
      </PageHero>
      <Section>
        <h2 className="text-center text-3xl font-bold">Frequently asked questions</h2>
        <div className="mt-10">
          <Faq />
        </div>
      </Section>
    </>
  );
}
