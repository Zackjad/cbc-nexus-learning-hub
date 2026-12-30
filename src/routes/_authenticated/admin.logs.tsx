import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { History, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { appHead } from "@/lib/app-head";
import { activityLogsQuery } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/logs")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Activity & Audit Logs",
      "Read-only, append-only audit trail of administrative and platform events.",
    ),
  component: AdminLogsPage,
});

function AdminLogsPage() {
  const { data: logs = [], isLoading } = useQuery(activityLogsQuery());
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (row) =>
        row.action.toLowerCase().includes(q) ||
        (row.entity_type ?? "").toLowerCase().includes(q) ||
        (row.actor_id ?? "").toLowerCase().includes(q),
    );
  }, [logs, search]);

  return (
    <AppPage
      title="Activity & Audit Logs"
      intro="Immutable, append-only trail of system actions, moderation events, and verifications."
    >
      <Panel
        title="Audit Trail"
        action={
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Filter action, entity, or actor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-background/60 pl-9"
            />
          </div>
        }
      >
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading activity logs…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={History}
            title="No audit events found"
            description="System events written to activity_logs will appear here in reverse chronological order."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(row.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-xs">
                        {row.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {row.entity_type ?? "—"}
                      {row.entity_id ? (
                        <span className="ml-1 font-mono text-muted-foreground">
                          ({row.entity_id.slice(0, 8)})
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {row.actor_id ? row.actor_id.slice(0, 8) : "system"}
                    </TableCell>
                    <TableCell className="max-w-xs truncate font-mono text-xs text-muted-foreground">
                      {JSON.stringify(row.details ?? {})}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Panel>
    </AppPage>
  );
}
