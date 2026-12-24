import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { plans } from "@/lib/site-content";

export function PlanCards() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {plans.map((p) => (
        <article
          key={p.name}
          className={`flex flex-col rounded-3xl border p-7 ${
            p.highlighted
              ? "border-accent-strong bg-gradient-panel shadow-glow"
              : "border-border bg-card"
          }`}
        >
          <h3 className="text-2xl font-bold">{p.name}</h3>
          <p className="mt-2 text-muted-foreground">{p.summary}</p>
          <p className="mt-5 text-sm font-medium text-lilac">
            {p.name === "Free" ? "No payment needed" : "Price to be confirmed"}
          </p>
          <ul className="mt-6 flex-1 space-y-3">
            {p.features.map((f) => (
              <li key={f} className="flex items-start gap-3 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
          <Button asChild variant={p.highlighted ? "hero" : "glass"} size="xl" className="mt-8">
            <Link to="/register">Choose {p.name}</Link>
          </Button>
        </article>
      ))}
    </div>
  );
}
