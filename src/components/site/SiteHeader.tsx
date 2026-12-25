import { Link } from "@tanstack/react-router";
import { ChevronDown, Menu } from "lucide-react";
import { useState } from "react";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { features } from "@/lib/site-content";

const linkClass =
  "rounded-full border border-transparent px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:border-accent-strong data-[status=active]:bg-accent data-[status=active]:text-foreground";

const resourceLinks = [
  { label: "Digital Library", hash: "library" },
  { label: "Video Lessons", hash: "video" },
  { label: "Career Guidance", hash: "careers" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="CBC NEXUS home" className="shrink-0">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center lg:flex">
          <Link to="/" className={linkClass} activeOptions={{ exact: true }}>
            Home
          </Link>
          <Link to="/about" className={linkClass}>
            About
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className={`${linkClass} inline-flex items-center gap-1`}>
              Features <ChevronDown className="size-4" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              {features.map((f) => (
                <DropdownMenuItem key={f.id} asChild>
                  <Link to="/features" hash={f.id}>
                    <f.icon className="size-4 text-lilac" aria-hidden /> {f.title}
                  </Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Link to="/pricing" className={linkClass}>
            Pricing
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className={`${linkClass} inline-flex items-center gap-1`}>
              Resources <ChevronDown className="size-4" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              {resourceLinks.map((r) => (
                <DropdownMenuItem key={r.hash} asChild>
                  <Link to="/resources" hash={r.hash}>
                    {r.label}
                  </Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem asChild>
                <Link to="/contact">Contact and Support</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <Button asChild variant="hero">
              <Link to="/dashboard">Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" className="rounded-full">
                <Link to="/login">Login</Link>
              </Button>
              <Button asChild variant="hero">
                <Link to="/register">Create Account</Link>
              </Button>
            </>
          )}
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-80 overflow-y-auto bg-panel">
            <SheetTitle className="px-4 pt-4">
              <Logo />
            </SheetTitle>
            <nav aria-label="Mobile" className="flex flex-col gap-1 px-4 pb-6">
              {(
                [
                  ["/", "Home"],
                  ["/about", "About"],
                  ["/features", "Features"],
                  ["/pricing", "Pricing"],
                  ["/resources", "Resources"],
                  ["/contact", "Contact"],
                ] as const
              ).map(([to, label]) => (
                <Link
                  key={to}
                  to={to}
                  onClick={close}
                  className="rounded-xl px-3 py-3 text-base font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  {label}
                </Link>
              ))}
              <div className="mt-4 grid gap-2">
                {user ? (
                  <Button asChild variant="hero" size="xl">
                    <Link to="/dashboard" onClick={close}>
                      Dashboard
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="glass" size="xl">
                      <Link to="/login" onClick={close}>
                        Sign In
                      </Link>
                    </Button>
                    <Button asChild variant="hero" size="xl">
                      <Link to="/register" onClick={close}>
                        Create Account
                      </Link>
                    </Button>
                  </>
                )}
              </div>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
