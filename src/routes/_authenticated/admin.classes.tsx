import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { BookOpen } from "lucide-react";

import { AdminSearch, Pager } from "@/components/app/admin-parts";
import { AppError, AppPage, EmptyState, Panel } from "@/components/app/parts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { adminClassesQuery } from "@/lib/admin-queries";
import { parseListSearch, type ListSearch } from "@/lib/admin-search";
import { appHead } from "@/lib/app-head";

export const Route = createFileRoute("/_authenticated/admin/classes")({
  staticData: { sitemap: false },
  head: () => appHead("Classes — Admin Portal", "Every CBC NEXUS class, for administrators."),
  validateSearch: (search: Record<string, unknown>): ListSearch => parseListSearch(search),
  loaderDeps: ({ search }) => ({ q: search.q, page: search.page }),
  loader: async ({ context, deps }) => {
    if (!context.isAdmin) return;
    await context.queryClient.ensureQueryData(adminClassesQuery(deps));
  },
  errorComponent: () => <AppError message="We could not load the classes." />,
  notFoundComponent: () => <AppError message="We could not load the classes." />,
  component: Page,
});

function Page() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: classes } = useSuspenseQuery(adminClassesQuery(search));

  const page = search.page ?? 1;
  const total = classes[0]?.total ?? 0;
  const go = (next: Record<string, unknown>) =>
    void navigate({ to: ".", search: parseListSearch(next) });

  return (
    <AppPage title="Classes" intro="Every class teachers have created, newest first.">
      <Panel>
        <AdminSearch
          key={search.q ?? ""}
          initial={search.q ?? ""}
          label="Search by class, subject or teacher"
          onSearch={(q) => go({ q })}
        />

        {classes.length === 0 ? (
          <div className="mt-6">
            <EmptyState icon={BookOpen} title={search.q ? "No classes match" : "No classes yet"}>
              {search.q
                ? "Try a different class, subject or teacher name."
                : "Classes appear here as soon as a teacher creates one."}
            </EmptyState>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Class</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead className="text-right">Learners</TableHead>
                  <TableHead className="text-right">Lessons</TableHead>
                  <TableHead className="text-right">Assignments</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.subject}</TableCell>
                    <TableCell>Grade {c.grade}</TableCell>
                    <TableCell>
                      <span className="block">{c.teacher_name || "—"}</span>
                      <span className="block text-xs text-muted-foreground">{c.teacher_email ?? ""}</span>
                    </TableCell>
                    <TableCell className="text-right">{c.student_count}</TableCell>
                    <TableCell className="text-right">{c.lesson_count}</TableCell>
                    <TableCell className="text-right">{c.assignment_count}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {format(new Date(c.created_at), "d MMM yyyy")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager
          page={page}
          total={total}
          shown={classes.length}
          noun="classes"
          onPage={(p) => go({ q: search.q, page: p })}
        />
      </Panel>
    </AppPage>
  );
}
