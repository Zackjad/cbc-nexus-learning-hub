import { createFileRoute } from "@tanstack/react-router";

import { PageHero, Section } from "@/components/site/PageHero";
import { PlanCards } from "@/components/site/PlanCards";
import { paymentMethods } from "@/lib/site-content";

export const Route = createFileRoute("/pricing")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Pricing — CBC NEXUS" },
      {
        name: "description",
        content:
          "Free, Premium and Ultimate plans for CBC NEXUS, with payment by M-Pesa, card, Airtel Money or bank transfer.",
      },
      { property: "og:title", content: "Pricing — CBC NEXUS" },
      { property: "og:description", content: "Compare the Free, Premium and Ultimate plans." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pricing,
});

function Pricing() {
  return (
    <>
      <PageHero eyebrow="Pricing" title="Start free. Grow when you are ready.">
        Three plans are planned. Prices for Premium and Ultimate will be shown here once they are
        confirmed.
      </PageHero>
      <Section>
        <PlanCards />
        <div className="mt-12 rounded-3xl border border-border bg-card p-7 text-center">
          <h2 className="text-xl font-bold">Planned payment methods</h2>
          <ul className="mt-5 flex flex-wrap justify-center gap-3">
            {paymentMethods.map((m) => (
              <li key={m} className="rounded-full border border-border bg-background px-5 py-2 text-sm font-medium">
                {m}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-muted-foreground">
            A subscription starts only after the payment has been confirmed.
          </p>
        </div>
      </Section>
    </>
  );
}
