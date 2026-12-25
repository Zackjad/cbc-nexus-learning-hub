import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { GraduationCap, Presentation, Users } from "lucide-react";

import { AuthCard } from "@/components/site/AuthCard";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ADMIN_USERS_PAGE_SIZE, adminUsersQuery, isAdminQuery } from "@/lib/account-queries";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin Portal — CBC NEXUS" },
      { name: "description", content: "CBC NEXUS administrator dashboard." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Admin Portal — CBC NEXUS" },
      { property: "og:description", content: "CBC NEXUS administrator dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const isAdmin = await context.queryClient.ensureQueryData(isAdminQuery(context.userId));
    // The database returns other people's rows to administrators only; this just skips a wasted read.
    if (isAdmin) await context.queryClient.ensureQueryData(adminUsersQuery());
  },
  errorComponent: AdminError,
  notFoundComponent: AdminError,
  component: Page,
});

function AdminError() {
  return (
    <AuthCard title="Admin Portal" intro="We could not load the dashboard. Please try again.">
      <Button asChild variant="hero" size="xl" className="w-full">
        <Link to="/dashboard">Back to Dashboard</Link>
      </Button>
    </AuthCard>
  );
}

function Page() {
  const { userId } = Route.useRouteContext();
  const { data: isAdmin } = useSuspenseQuery(isAdminQuery(userId));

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
  return <Dashboard />;
}

function Dashboard() {
  const { data } = useSuspenseQuery(adminUsersQuery());
  const cards = [
    { label: "Total users", value: data.total, icon: Users },
    { label: "Students", value: data.students, icon: GraduationCap },
    { label: "Teachers", value: data.teachers, icon: Presentation },
  ];

  return (
    <section className="bg-aurora px-4 py-12 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold sm:text-4xl">Admin Portal</h1>
        <p className="mt-3 text-muted-foreground">Live figures from registered accounts.</p>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {cards.map((c) => (
            <div
              key={c.label}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border border-border bg-gradient-panel p-6 shadow-card"
            >
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{c.label}</p>
                <p className="mt-1 text-3xl font-bold">{c.value}</p>
              </div>
              <c.icon className="size-8 shrink-0 text-lilac" aria-hidden />
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-3xl border border-border bg-gradient-panel p-4 shadow-card sm:p-6">
          <h2 className="text-xl font-semibold">Users</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.total > data.users.length
              ? `Showing the newest ${ADMIN_USERS_PAGE_SIZE} of ${data.total} accounts.`
              : "Newest accounts first."}
          </p>
          {data.users.length === 0 ? (
            <p className="mt-6 text-muted-foreground">No accounts yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Grade / School</TableHead>
                    <TableHead>Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                      <TableCell>{u.email ?? "—"}</TableCell>
                      <TableCell>
                        {u.account_type === "teacher"
                          ? "Teacher"
                          : u.account_type === "student"
                            ? "Student"
                            : "Not set"}
                      </TableCell>
                      <TableCell>
                        {u.grade != null ? `Grade ${u.grade}` : (u.school ?? "—")}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {format(new Date(u.created_at), "d MMM yyyy")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
