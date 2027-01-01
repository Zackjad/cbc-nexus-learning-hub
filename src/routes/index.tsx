import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  GraduationCap,
  Layers,
  LineChart,
  Rocket,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Faq } from "@/components/site/Faq";
import { Section } from "@/components/site/PageHero";
import { PlanCards } from "@/components/site/PlanCards";
import { Button } from "@/components/ui/button";
import { features } from "@/lib/site-content";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "CBC NEXUS — Learn. Connect. Discover." },
      {
        name: "description",
        content:
          "A complete digital learning ecosystem for Kenyan students, teachers and educational institutions, aligned with the CBC curriculum for Grades 6 to 12.",
      },
      { property: "og:title", content: "CBC NEXUS — Learn. Connect. Discover." },
      {
        property: "og:description",
        content:
          "Lessons, assessments, a study assistant, a digital library and career guidance for Kenyan learners in Grades 6 to 12.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const capabilities = [
  { icon: GraduationCap, value: "Grades 6–12", label: "Supported grade levels" },
  { icon: Users, value: "Students and teachers", label: "Account types" },
  { icon: Layers, value: "7 learning tools", label: "In one platform" },
  { icon: ShieldCheck, value: "Role-based access", label: "Each person sees only their own area" },
];

const reasons = [
  { icon: Target, title: "Personalised Learning", text: "Learn at your own pace." },
  { icon: LineChart, title: "Track Progress", text: "Monitor your performance." },
  { icon: ShieldCheck, title: "Expert Resources", text: "Access approved educational materials." },
  { icon: Rocket, title: "Future-Ready Skills", text: "Prepare for tomorrow." },
];

const steps = [
  { title: "Create your account", text: "Register as a student or a teacher and choose your grade." },
  { title: "Join your learning areas", text: "Open lessons, library materials and videos for your grade." },
  { title: "Learn and get assessed", text: "Complete tasks and see achievement levels and teacher feedback." },
];

const prompts = [
  "Explain photosynthesis in simple terms.",
  "Give me revision questions.",
  "Summarise this chapter.",
  "Help me understand mathematics.",
];

const heroPoster = "/assets/cbc-nexus-home-poster.png";
const heroMediaClassName =
  "mt-12 block aspect-video w-full rounded-[2rem] border border-border object-contain shadow-card lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:aspect-auto lg:h-full lg:w-[62%] lg:rounded-none lg:border-0 lg:shadow-none lg:object-cover lg:[mask-image:linear-gradient(to_right,transparent,black_40%)]";

function HeroAnimation() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(true);
  const [playbackFailed, setPlaybackFailed] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(mediaQuery.matches);

    updatePreference();
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || prefersReducedMotion) return;

    void video.play().catch(() => setPlaybackFailed(true));
  }, [prefersReducedMotion]);

  if (prefersReducedMotion || playbackFailed) {
    return (
      <img
        src={heroPoster}
        alt="CBC NEXUS logo with the tagline: Learn smarter. Connect better. Achieve more."
        width={640}
        height={360}
        className={heroMediaClassName}
      />
    );
  }

  return (
    <video
      ref={videoRef}
      aria-label="CBC NEXUS classroom animation"
      className={heroMediaClassName}
      autoPlay
      controls
      loop
      muted
      onError={() => setPlaybackFailed(true)}
      playsInline
      poster={heroPoster}
      preload="auto"
    >
      <source src="/assets/cbc-nexus-home-animation.mp4" type="video/mp4" />
    </video>
  );
}

function Index() {
  return (
    <>
      <section className="bg-aurora relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:py-32">
          <div className="relative z-10 lg:max-w-xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-4 py-1.5 text-sm text-lilac backdrop-blur-md">
              <Sparkles className="size-4" aria-hidden /> Built for the Kenyan CBC curriculum
            </p>
            <h1 className="text-gradient-brand mt-6 text-5xl font-extrabold leading-[1.05] sm:text-6xl xl:text-7xl">
              CBC NEXUS
            </h1>
            <p className="mt-4 font-display text-2xl font-semibold sm:text-3xl">
              Learn. Connect. <span className="text-lilac">Discover.</span>
            </p>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              A complete digital learning ecosystem for Kenyan students, teachers and educational
              institutions, powered by innovation and aligned with the CBC curriculum.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="hero" size="xl">
                <Link to="/register">
                  Start Learning Free <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="glass" size="xl">
                <Link to="/features">Explore Features</Link>
              </Button>
            </div>
          </div>
          <HeroAnimation />
        </div>
      </section>

      <section aria-label="Platform features" className="border-y border-border bg-panel/50">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-px px-4 py-6 sm:grid-cols-4 sm:px-6 lg:grid-cols-7">
          {features.map((f) => (
            <li key={f.id}>
              <Link
                to="/features"
                hash={f.id}
                className="flex h-full flex-col items-center gap-3 rounded-2xl p-4 text-center transition-colors hover:bg-accent lg:rounded-none lg:border-l lg:border-border lg:hover:rounded-2xl"
              >
                <span className="grid size-12 place-items-center rounded-2xl bg-gradient-brand shadow-glow">
                  <f.icon className="size-6" aria-hidden />
                </span>
                <span className="text-sm font-semibold leading-snug">{f.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Section className="!py-12">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((c) => (
            <div key={c.label} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5">
              <c.icon className="size-8 shrink-0 text-lilac" aria-hidden />
              <div className="min-w-0">
                <dd className="font-display text-lg font-bold">{c.value}</dd>
                <dt className="text-sm text-muted-foreground">{c.label}</dt>
              </div>
            </div>
          ))}
        </dl>
      </Section>

      <Section>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-lilac">
            Why choose CBC NEXUS?
          </p>
          <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
            More Than Just a <span className="text-lilac">Learning</span> Platform
          </h2>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {reasons.map((r) => (
            <article key={r.title} className="rounded-3xl border border-border bg-gradient-panel p-7 shadow-card">
              <span className="grid size-12 place-items-center rounded-2xl bg-accent text-lilac">
                <r.icon className="size-6" aria-hidden />
              </span>
              <h3 className="mt-5 text-xl font-bold">{r.title}</h3>
              <p className="mt-2 text-muted-foreground">{r.text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section className="!pt-0">
        <div className="rounded-[2rem] border border-border bg-card p-8 sm:p-12">
          <h2 className="text-3xl font-bold sm:text-4xl">How it works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="font-display text-5xl font-extrabold text-primary">0{i + 1}</span>
                <h3 className="mt-3 text-xl font-bold">{s.title}</h3>
                <p className="mt-2 text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      <Section className="!pt-0">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-lilac">NEXUS AI</p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">A study assistant that explains at your level</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              NEXUS AI is designed to explain topics, generate revision exercises and guide learners
              step by step, adapting its answers to the learner's grade.
            </p>
            <Button asChild variant="glass" size="xl" className="mt-7">
              <Link to="/features" hash="nexus-ai">
                About NEXUS AI <ArrowRight aria-hidden />
              </Link>
            </Button>
          </div>
          <div className="rounded-3xl border border-border bg-gradient-panel p-6 shadow-card">
            <p className="text-sm text-muted-foreground">Learners will be able to ask things like</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {prompts.map((p) => (
                <li key={p} className="rounded-2xl border border-border bg-background/60 p-4 text-sm">
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section className="!pt-0">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">Plans for every learner</h2>
          <p className="mt-3 text-muted-foreground">Start free. Upgrade when you need more.</p>
        </div>
        <div className="mt-12">
          <PlanCards />
        </div>
      </Section>

      <Section className="!pt-0">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Frequently asked questions</h2>
        <div className="mt-10">
          <Faq />
        </div>
      </Section>
    </>
  );
}
