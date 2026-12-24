import type { ReactNode } from "react";

export function PageHero({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <section className="bg-aurora border-b border-border">
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-lilac">{eyebrow}</p>
        <h1 className="mt-4 text-4xl font-bold sm:text-5xl">{title}</h1>
        {children ? (
          <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">{children}</p>
        ) : null}
      </div>
    </section>
  );
}

export function Section({
  id,
  className = "",
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 ${className}`}>
      {children}
    </section>
  );
}
