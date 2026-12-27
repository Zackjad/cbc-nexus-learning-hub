import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

import { AppError } from "@/components/app/parts";
import { AuthCard } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { isAdminQuery } from "@/lib/account-queries";

// Shared frame of the admin pages. The check here only decides what to draw:
// the database returns admin data to administrators and to nobody else.
export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async ({ context }) => {
    const isAdmin = await context.queryClient.ensureQueryData(isAdminQuery(context.userId));
    return { isAdmin };
  },
  errorComponent: () => <AppError message="We could not load the admin portal." />,
  notFoundComponent: () => <AppError message="That admin page does not exist." />,
  component: Layout,
});

const tab =
  "rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-gradient-brand data-[status=active]:text-primary-foreground";

function Layout() {
  const { isAdmin } = Route.useRouteContext();

  if (!isAdmin) {
    return (
      <AuthCard
        title="Administrators only"
        intro="Your account does not have administrator access."
      >
        <Button asChild variant="hero" size="xl" className="w-full">
          <Link to="/dashboard">Back to Dashboard</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-8">
        <nav
          aria-label="Admin sections"
          className="inline-grid grid-flow-col gap-1 rounded-full border border-border bg-panel/60 p-1"
        >
          <Link to="/admin" activeOptions={{ exact: true }} className={tab}>
            Overview
          </Link>
          <Link to="/admin/users" className={tab}>
            Users
          </Link>
          <Link to="/admin/classes" className={tab}>
            Classes
          </Link>
          <Link to="/admin/content" className={tab}>
            Site content
          </Link>
        </nav>
      </div>
      <Outlet />
    </>
  );
}
