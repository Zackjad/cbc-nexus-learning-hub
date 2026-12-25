import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/app/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";

// Everything under this folder needs a signed-in person. The session lives in the
// browser, so this subtree is not rendered on the server.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
    return { userId: data.user.id };
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery(context.userId)),
      context.queryClient.ensureQueryData(isAdminQuery(context.userId)),
    ]);
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { userId } = Route.useRouteContext();
  const { data: profile } = useSuspenseQuery(profileQuery(userId));
  const { data: isAdmin } = useSuspenseQuery(isAdminQuery(userId));

  return (
    <AppShell name={profile?.full_name ?? ""} isAdmin={isAdmin}>
      <Outlet />
    </AppShell>
  );
}
