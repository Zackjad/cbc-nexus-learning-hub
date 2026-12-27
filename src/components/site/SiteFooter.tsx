import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { Logo } from "@/components/site/Logo";
import { SupportLinksRow } from "@/components/site/SocialLinks";
import { developerProfileQuery, INITIAL_DEVELOPER_PROFILE } from "@/lib/platform-queries";

const cols = [
  {
    title: "Platform",
    links: [
      ["/features", "Features"],
      ["/pricing", "Pricing"],
      ["/resources", "Resources"],
    ],
  },
  {
    title: "Company",
    links: [
      ["/about", "About"],
      ["/contact", "Contact and Support"],
    ],
  },
  {
    title: "Account",
    links: [
      ["/login", "Sign In"],
      ["/register", "Create Account"],
    ],
  },
] as const;

export function SiteFooter() {
  const { data: profile = INITIAL_DEVELOPER_PROFILE } = useQuery(developerProfileQuery());

  return (
    <footer className="border-t border-border bg-panel/40">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Learn. Connect. Discover. A digital learning ecosystem for Kenyan learners in Grades 6
            to 12, aligned with the CBC curriculum.
          </p>
          <SupportLinksRow profile={profile} compact className="mt-4" />
        </div>
        {cols.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h2 className="text-sm font-semibold">{c.title}</h2>
            <ul className="mt-3 space-y-2">
              {c.links.map(([to, label]) => (
                <li key={to}>
                  <Link to={to} className="text-sm text-muted-foreground hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-7xl px-4 py-5 text-sm text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} CBC NEXUS. Developed by {profile.name || "Daemyn Zaccur"}.
        </p>
      </div>
    </footer>
  );
}
