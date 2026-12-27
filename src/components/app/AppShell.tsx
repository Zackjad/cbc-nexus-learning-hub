import { Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { UserAvatar } from "@/components/app/UserAvatar";
import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { describeAuthError } from "@/lib/auth-errors";

const itemClass =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground data-[status=active]:bg-gradient-brand data-[status=active]:text-primary-foreground data-[status=active]:shadow-glow";

function Nav({ isAdmin, onNavigate }: { isAdmin: boolean; onNavigate?: () => void }) {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const click = onNavigate ? { onClick: onNavigate } : {};

  return (
    <nav aria-label="Dashboard" className="flex flex-1 flex-col gap-1">
      <Link to="/dashboard" className={itemClass} {...click}>
        <LayoutDashboard className="size-4" aria-hidden /> Dashboard
      </Link>
      <Link to="/classes" className={itemClass} {...click}>
        <BookOpen className="size-4" aria-hidden /> My Classes
      </Link>
      <Link to="/assignments" className={itemClass} {...click}>
        <ClipboardList className="size-4" aria-hidden /> Assignments
      </Link>
      <Link to="/account" className={itemClass} {...click}>
        <UserRound className="size-4" aria-hidden /> Profile
      </Link>
      {isAdmin ? (
        <Link to="/admin" className={itemClass} {...click}>
          <ShieldCheck className="size-4" aria-hidden /> Admin Portal
        </Link>
      ) : null}
      <button
        type="button"
        className={`${itemClass} mt-auto cursor-pointer text-left`}
        onClick={async () => {
          try {
            await signOut();
            await navigate({ to: "/login", replace: true });
          } catch (e) {
            toast.error(describeAuthError(e));
          }
        }}
      >
        <LogOut className="size-4" aria-hidden /> Sign Out
      </button>
    </nav>
  );
}

export function AppShell({
  name,
  detail,
  avatarPath,
  isAdmin,
  children,
}: {
  name: string;
  /** Shown under the name, such as the grade. */
  detail: string;
  avatarPath: string | null;
  isAdmin: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-8 border-r border-border bg-panel/50 p-5 lg:flex">
        <Link to="/" aria-label="CBC NEXUS home">
          <Logo />
        </Link>
        <Nav isAdmin={isAdmin} />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 grid h-16 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur-xl sm:px-8">
          <div className="min-w-0 lg:hidden">
            <Link to="/" aria-label="CBC NEXUS home">
              <Logo />
            </Link>
          </div>
          <div className="hidden lg:block" />
          <Link
            to="/account"
            aria-label="Your profile"
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-full py-1 pl-1 pr-1 transition-colors hover:bg-accent/60 sm:pr-4"
          >
            <UserAvatar name={name} path={avatarPath} />
            <span className="hidden min-w-0 max-w-48 text-left sm:block">
              <span className="block truncate text-sm font-semibold">{name || "Add your name"}</span>
              <span className="block truncate text-xs text-muted-foreground">{detail}</span>
            </span>
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Open menu">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-72 flex-col gap-6 bg-panel p-5">
              <SheetTitle>
                <Logo />
              </SheetTitle>
              <Nav isAdmin={isAdmin} onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
        </header>
        <div className="bg-aurora min-h-[calc(100vh-4rem)]">{children}</div>
      </div>
    </div>
  );
}
