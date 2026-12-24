import { createFileRoute, Link } from "@tanstack/react-router";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create Account — CBC NEXUS" },
      { name: "description", content: "Create Account for CBC NEXUS students and teachers." },
      { property: "og:title", content: "Create Account — CBC NEXUS" },
      { property: "og:description", content: "Create Account for CBC NEXUS students and teachers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <section className="bg-aurora px-4 py-20 sm:py-28">
      <div className="mx-auto max-w-md rounded-[2rem] border border-border bg-gradient-panel p-8 text-center shadow-card sm:p-10">
        <Logo className="justify-center" />
        <h1 className="mt-8 text-3xl font-bold">Create your account</h1>
        <p className="mt-4 text-muted-foreground">Registration for students and teachers is not open yet. It opens when CBC NEXUS launches.</p>
        <Button asChild variant="glass" size="xl" className="mt-8">
          <Link to="/">Back to home</Link>
        </Button>
      </div>
    </section>
  );
}
