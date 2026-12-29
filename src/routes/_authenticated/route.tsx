import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AppShell } from "@/components/app/AppShell";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { isAdminQuery, profileQuery } from "@/lib/account-queries";

// Everything under this folder requires a signed-in user when Supabase is configured.
// In unconfigured preview environments, routes render honest empty states without mock data.
export const Route = createFileRoute("/_authenticated")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async () => {
    if (!isSupabaseConfigured()) {
      return { userId: "", previewMode: true as const };
    }
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
    return { userId: data.user.id, previewMode: false as const };
  },
  loader: async ({ context }) => {
    if (context.previewMode) return;
    await Promise.all([
      context.queryClient.ensureQueryData(profileQuery(context.userId)),
      context.queryClient.ensureQueryData(isAdminQuery(context.userId)),
    ]);
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { userId, previewMode } = Route.useRouteContext();
  const { data: profile } = useQuery({
    ...profileQuery(userId),
    enabled: !previewMode && Boolean(userId),
  });
  const { data: isAdmin = false } = useQuery({
    ...isAdminQuery(userId),
    enabled: !previewMode && Boolean(userId),
  });

  const type =
    profile?.account_type === "teacher"
      ? "Teacher"
      : profile?.account_type === "student"
        ? "Student"
        : "";
  const detail = previewMode
    ? "Backend not connected"
    : [isAdmin ? "Administrator" : type, profile?.grade != null ? `Grade ${profile.grade}` : ""]
        .filter(Boolean)
        .join(" · ") || "CBC NEXUS";

  return (
    <AppShell
      userId={userId}
      name={profile?.full_name ?? ""}
      detail={detail}
      avatarPath={profile?.avatar_path ?? null}
      accountType={profile?.account_type ?? null}
      isAdmin={isAdmin}
    >
      <Outlet />
    </AppShell>
  );
}
