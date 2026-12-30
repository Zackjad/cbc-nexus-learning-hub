import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Users } from "lucide-react";
import { toast } from "sonner";

import { accountTypeLabel, AdminSearch, Pager, RoleBadge } from "@/components/app/admin-parts";
import { AppError, AppPage, EmptyState, Panel } from "@/components/app/parts";
import { authInputClass } from "@/components/site/AuthCard";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import {
  adminUsersQuery,
  describeAdminError,
  isSuperAdminQuery,
  type AdminUserRow,
} from "@/lib/admin-queries";
import { parseUsersSearch, type UsersSearch } from "@/lib/admin-search";
import { appHead } from "@/lib/app-head";

export const Route = createFileRoute("/_authenticated/admin/users")({
  staticData: { sitemap: false },
  head: () => appHead("Users — Admin Portal", "Every CBC NEXUS account, for administrators."),
  validateSearch: (search: Record<string, unknown>): UsersSearch => parseUsersSearch(search),
  loaderDeps: ({ search }) => ({ q: search.q, type: search.type, page: search.page }),
  loader: async ({ context, deps }) => {
    if (!context.isAdmin) return;
    await Promise.all([
      context.queryClient.ensureQueryData(adminUsersQuery(deps)),
      context.queryClient.ensureQueryData(isSuperAdminQuery(context.userId)),
    ]);
  },
  errorComponent: () => <AppError message="We could not load the users." />,
  notFoundComponent: () => <AppError message="We could not load the users." />,
  component: Page,
});

function AccessButton({ user }: { user: AdminUserRow }) {
  const queryClient = useQueryClient();
  const isAdmin = user.roles.includes("admin");
  const name = user.full_name || user.email || "this account";

  const change = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("admin_set_admin", {
        _user_id: user.id,
        _make_admin: !isAdmin,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast.success(isAdmin ? `Admin access removed from ${name}` : `${name} is now an administrator`);
    },
    onError: (error) => toast.error(describeAdminError(error)),
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={change.isPending}>
          {isAdmin ? "Remove admin" : "Make admin"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="bg-panel">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isAdmin ? `Remove admin access from ${name}?` : `Make ${name} an administrator?`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isAdmin
              ? "They will no longer be able to open the Admin Portal."
              : "They will be able to open the Admin Portal and see every account and class."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => change.mutate()}>
            {isAdmin ? "Remove admin" : "Make admin"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Page() {
  const { userId } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: users } = useSuspenseQuery(adminUsersQuery(search));
  const { data: isSuper } = useSuspenseQuery(isSuperAdminQuery(userId));

  const page = search.page ?? 1;
  const total = users[0]?.total ?? 0;
  const go = (next: Record<string, unknown>) =>
    void navigate({ to: ".", search: parseUsersSearch(next) });

  return (
    <AppPage title="Users" intro="Every registered account, newest first.">
      <Panel>
        <AdminSearch
          key={search.q ?? ""}
          initial={search.q ?? ""}
          label="Search by name or email"
          onSearch={(q) => go({ q, type: search.type })}
        >
          <Select
            value={search.type ?? "all"}
            onValueChange={(type) => go({ q: search.q, type })}
          >
            <SelectTrigger aria-label="Account type" className={`${authInputClass} sm:w-44`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="student">Students</SelectItem>
              <SelectItem value="teacher">Teachers</SelectItem>
              <SelectItem value="none">Not set</SelectItem>
            </SelectContent>
          </Select>
        </AdminSearch>

        {users.length === 0 ? (
          <div className="mt-6">
            <EmptyState icon={Users} title="No accounts match">
              Try a different name, email or account type.
            </EmptyState>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Grade / School</TableHead>
                  <TableHead>Access</TableHead>
                  <TableHead>Joined</TableHead>
                  {isSuper ? <TableHead className="text-right">Action</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                    <TableCell>{u.email ?? "—"}</TableCell>
                    <TableCell>{accountTypeLabel(u.account_type)}</TableCell>
                    <TableCell>{u.grade != null ? `Grade ${u.grade}` : (u.school ?? "—")}</TableCell>
                    <TableCell>
                      <RoleBadge roles={u.roles} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {format(new Date(u.created_at), "d MMM yyyy")}
                    </TableCell>
                    {isSuper ? (
                      <TableCell className="text-right">
                        {u.id === userId ? (
                          <span className="text-sm text-muted-foreground">You</span>
                        ) : u.roles.includes("super_admin") ? null : (
                          <AccessButton user={u} />
                        )}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager
          page={page}
          total={total}
          shown={users.length}
          noun="accounts"
          onPage={(p) => go({ q: search.q, type: search.type, page: p })}
        />
      </Panel>
    </AppPage>
  );
}
