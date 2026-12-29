import { createFileRoute, Link, Outlet } from "@tanstack/react-router";

import { AppError } from "@/components/app/parts";
import { AuthCard } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { isAdminQuery } from "@/lib/account-queries";

// Shared frame of the admin pages. Strictly enforced when Supabase is configured;
// preview environments without backend credentials show honest empty states.
export const Route = createFileRoute("/_authenticated/admin")({
  staticData: { sitemap: false },
  beforeLoad: async ({ context }) => {
    if (context.previewMode || !isSupabaseConfigured()) {
      return { isAdmin: true };
    }
    const isAdmin = await context.queryClient.ensureQueryData(isAdminQuery(context.userId));
    return { isAdmin };
  },
  errorComponent: () => <AppError message="We could not load the admin portal." />,
  notFoundComponent: () => <AppError message="That admin page does not exist." />,
  component: Layout,
});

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

  return <Outlet />;
}
