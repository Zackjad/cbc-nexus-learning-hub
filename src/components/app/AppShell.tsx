import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Activity,
  Award,
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Compass,
  CreditCard,
  Crown,
  FileCheck2,
  FileSpreadsheet,
  FileUp,
  HelpCircle,
  LayoutDashboard,
  Library,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  NotebookPen,
  PenTool,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  UserCheck,
  UserRound,
  Users,
  Video,
  Wifi,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { UserAvatar } from "@/components/app/UserAvatar";
import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/use-auth";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { describeAuthError } from "@/lib/auth-errors";
import { dynamicDb, notificationsQuery } from "@/lib/platform-queries";
import { cn } from "@/lib/utils";

type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

const STUDENT_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/classes", label: "My Classes", icon: BookOpen },
  { to: "/classroom", label: "Digital Classroom", icon: PenTool },
  { to: "/assignments", label: "Assignments", icon: ClipboardList },
  { to: "/exams", label: "Exams & Quizzes", icon: FileSpreadsheet },
  { to: "/timetable", label: "Timetable", icon: CalendarDays },
  { to: "/attendance", label: "Attendance", icon: UserCheck },
  { to: "/results", label: "Results & Reports", icon: Award },
  { to: "/planner", label: "Study Planner", icon: NotebookPen },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/library", label: "Digital Library", icon: Library },
  { to: "/assessments", label: "Assessments", icon: ClipboardCheck },
  { to: "/nexus-ai", label: "NEXUS AI", icon: Brain },
  { to: "/careers", label: "Career Guidance", icon: Compass },
  { to: "/offline", label: "Offline Mode", icon: WifiOff },
  { to: "/premium", label: "Premium (KSh 100)", icon: Crown },
];

const TEACHER_NAV: NavItem[] = [
  { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/classes", label: "My Classes", icon: BookOpen },
  { to: "/classroom", label: "Digital Classroom", icon: PenTool },
  { to: "/assignments", label: "Assignments", icon: ClipboardList },
  { to: "/exams", label: "Exams & Question Bank", icon: FileSpreadsheet },
  { to: "/timetable", label: "Timetable", icon: CalendarDays },
  { to: "/attendance", label: "Attendance", icon: UserCheck },
  { to: "/results", label: "Results & Reports", icon: Award },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/library", label: "Upload Resources", icon: FileUp },
  { to: "/assessments", label: "Assessments", icon: ClipboardCheck },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/nexus-ai", label: "NEXUS AI", icon: Brain },
  { to: "/verification", label: "Teacher Verification", icon: BadgeCheck },
];

const ADMIN_NAV: NavItem[] = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/users", label: "User Management", icon: Users },
  { to: "/admin/verifications", label: "Teacher Verification", icon: BadgeCheck },
  { to: "/admin/moderation", label: "Content Moderation", icon: FileCheck2 },
  { to: "/admin/curriculum", label: "Curriculum", icon: BookOpen },
  { to: "/admin/grading", label: "Grading & Terms", icon: Scale },
  { to: "/admin/classes", label: "Classes", icon: Video },
  { to: "/timetable", label: "Timetable", icon: CalendarDays },
  { to: "/attendance", label: "Attendance", icon: UserCheck },
  { to: "/results", label: "Results & Reports", icon: Award },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/billing", label: "Subscriptions & Billing", icon: CreditCard },
  { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { to: "/admin/tickets", label: "Support Tickets", icon: LifeBuoy },
  { to: "/admin/content", label: "About & Developer", icon: Sliders },
  { to: "/admin/logs", label: "Activity Logs", icon: Activity },
  { to: "/admin/settings", label: "System Settings", icon: Settings },
];

const itemClass =
  "flex items-center gap-3 rounded-xl border border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground whitespace-nowrap";

function PortalNav({
  items,
  online,
  onNavigate,
}: {
  items: NavItem[];
  online: boolean;
  onNavigate?: () => void;
}) {
  const click = onNavigate ? { onClick: onNavigate } : {};

  return (
    <div className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
      <nav aria-label="Portal navigation" className="grid gap-0.5">
        {items.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            {...(item.exact ? { activeOptions: { exact: true } } : {})}
            className={itemClass}
            activeProps={{ className: "nav-active-glow text-foreground" }}
            {...click}
          >
            <item.icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{item.label}</span>
          </Link>
        ))}
      </nav>

      <div className="mt-auto grid gap-0.5 border-t border-border/80 pt-3">
        <Link
          to="/account"
          className={itemClass}
          activeProps={{ className: "nav-active-glow text-foreground" }}
          {...click}
        >
          <Settings className="size-4 shrink-0" aria-hidden />
          <span>Settings</span>
        </Link>
        <Link
          to="/help"
          className={itemClass}
          activeProps={{ className: "nav-active-glow text-foreground" }}
          {...click}
        >
          <HelpCircle className="size-4 shrink-0" aria-hidden />
          <span>Help & Support</span>
        </Link>
        <Link
          to="/offline"
          className="mt-1 flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-background/50 px-3 py-2 text-xs font-medium transition-colors hover:border-accent-strong"
          {...click}
        >
          <span className="flex items-center gap-2">
            {online ? (
              <Wifi className="size-3.5 text-emerald-accent" aria-hidden />
            ) : (
              <WifiOff className="size-3.5 text-amber-accent" aria-hidden />
            )}
            <span>{online ? "Online" : "Offline Mode"}</span>
          </span>
          <span className="text-[11px] text-muted-foreground">
            {online ? "Connected" : "Local"}
          </span>
        </Link>
      </div>
    </div>
  );
}

function NotificationsMenu({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const { data: notifications = [] } = useQuery(notificationsQuery(userId));
  const unread = notifications.filter((n) => !n.read_at).length;

  async function markAllRead() {
    if (!userId || !isSupabaseConfigured()) return;
    const now = new Date().toISOString();
    await dynamicDb()
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", userId);
    await queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={unread > 0 ? `Notifications (${unread} unread)` : "Notifications"}
          className="relative rounded-xl text-muted-foreground hover:bg-accent/60 hover:text-foreground"
        >
          <Bell className="size-5" />
          {unread > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-white tabular-nums">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 bg-popover p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 ? (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="text-xs font-medium text-cyan-accent hover:underline"
            >
              Mark all read
            </button>
          ) : null}
        </div>
        {notifications.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-muted-foreground">
            No notifications yet. Events from your classes, submissions, and announcements appear here.
          </div>
        ) : (
          <ul className="max-h-80 divide-y divide-border/70 overflow-y-auto">
            {notifications.slice(0, 10).map((n) => (
              <li
                key={n.id}
                className={cn("px-4 py-3 text-xs", !n.read_at && "bg-primary/10")}
              >
                <p className="font-semibold text-foreground">{n.title}</p>
                <p className="mt-0.5 text-muted-foreground">{n.body}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-border px-4 py-2.5 text-center">
          <Link
            to="/notifications"
            className="text-xs font-medium text-cyan-accent hover:underline"
          >
            View all notifications & preferences
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({
  userId,
  name,
  detail,
  avatarPath,
  accountType,
  isAdmin,
  children,
}: {
  userId: string;
  name: string;
  detail: string;
  avatarPath: string | null;
  accountType?: "student" | "teacher" | null;
  isAdmin: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [online, setOnline] = useState(true);
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const configured = isSupabaseConfigured();

  useEffect(() => {
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  const inAdminPortal = pathname.startsWith("/admin");
  const inTeacherPortal =
    !inAdminPortal && (pathname.startsWith("/teacher") || pathname.startsWith("/verification") || accountType === "teacher");

  const activeNav = inAdminPortal ? ADMIN_NAV : inTeacherPortal ? TEACHER_NAV : STUDENT_NAV;
  const portalLabel = inAdminPortal
    ? "Admin Portal · System Control"
    : inTeacherPortal
      ? "Teacher Portal · Grade 6–12 CBC"
      : "Student Portal · CBC Curriculum";

  function onSearchSubmit(event: FormEvent) {
    event.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    void navigate({ to: "/library", search: { q } });
  }

  const canSwitchPortals = isAdmin || !configured;

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[16.25rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-5 border-r border-border bg-panel px-4 py-5 lg:flex">
        <Link to="/" aria-label="CBC NEXUS home" className="px-1">
          <Logo showTagline />
        </Link>
        <PortalNav items={activeNav} online={online} />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" aria-label="Open menu">
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-72 flex-col gap-5 border-r border-border bg-panel p-4">
                <SheetTitle className="px-1">
                  <Logo showTagline />
                </SheetTitle>
                <PortalNav items={activeNav} online={online} onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>

            <form onSubmit={onSearchSubmit} className="relative hidden max-w-md flex-1 sm:block">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search lessons, subjects, resources…"
                aria-label="Search platform resources"
                className="h-9.5 rounded-xl border-border bg-card/80 pl-9 text-sm"
              />
            </form>

            <span className="hidden truncate text-xs font-medium text-muted-foreground xl:inline">
              {portalLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <NotificationsMenu userId={userId} />
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="Help and Support"
              className="hidden rounded-xl text-muted-foreground hover:bg-accent/60 hover:text-foreground sm:inline-flex"
            >
              <Link to="/help">
                <HelpCircle className="size-5" />
              </Link>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  className="flex items-center gap-2.5 rounded-xl px-2 py-1 text-left transition-colors hover:bg-accent/60"
                >
                  <UserAvatar name={name || "User"} path={avatarPath} />
                  <span className="hidden min-w-0 max-w-36 sm:block">
                    <span className="block truncate text-sm font-semibold">
                      {name || (configured ? "Your account" : "Preview mode")}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{detail}</span>
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-popover">
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  {configured ? "Account" : "Preview (backend not connected)"}
                </DropdownMenuLabel>
                <DropdownMenuItem asChild>
                  <Link to="/account">
                    <UserRound className="size-4" /> Profile & Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/premium">
                    <Crown className="size-4 text-amber-accent" /> Premium (KSh 100)
                  </Link>
                </DropdownMenuItem>
                {canSwitchPortals ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-xs text-muted-foreground">
                      Portals
                    </DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link to="/dashboard">
                        <LayoutDashboard className="size-4" /> Student Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/teacher">
                        <BookOpen className="size-4" /> Teacher Dashboard
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/admin">
                        <ShieldCheck className="size-4 text-cyan-accent" /> Admin Dashboard
                      </Link>
                    </DropdownMenuItem>
                  </>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    if (!configured) {
                      await navigate({ to: "/login" });
                      return;
                    }
                    try {
                      await signOut();
                      await navigate({ to: "/login", replace: true });
                    } catch (e) {
                      toast.error(describeAuthError(e));
                    }
                  }}
                >
                  <LogOut className="size-4" /> {configured ? "Sign Out" : "Go to Login"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {!configured ? (
          <div className="border-b border-amber-accent/30 bg-amber-accent/10 px-4 py-2 text-center text-xs text-foreground/90 sm:px-6">
            Lovable Cloud is not connected in this preview — showing real empty states with no mock data. Add{" "}
            <span className="font-mono">VITE_SUPABASE_URL</span> and{" "}
            <span className="font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</span> from your Lovable Cloud project to enable live accounts and database records.
          </div>
        ) : null}

        <div className="bg-aurora min-h-[calc(100vh-4rem)]">{children}</div>
      </div>
    </div>
  );
}
