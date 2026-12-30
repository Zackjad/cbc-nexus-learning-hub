import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CreditCard, Receipt, Settings2, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";

import { AppPage, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { appHead } from "@/lib/app-head";
import {
  DEFAULT_PLATFORM_SETTINGS,
  formatKsh,
  mpesaTransactionsQuery,
  platformSettingsQuery,
  type MpesaTransaction,
} from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/billing")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Subscriptions & Billing",
      "Monitor verified M-Pesa STK Push transactions, revenue totals, and Premium plan settings.",
    ),
  component: AdminBillingPage,
});

const TX_BADGE: Record<MpesaTransaction["status"], string> = {
  success: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  pending: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  failed: "border-destructive/40 bg-destructive/15 text-destructive",
  cancelled: "border-border bg-secondary text-muted-foreground",
};

function AdminBillingPage() {
  const { data: tx = [], isLoading } = useQuery(mpesaTransactionsQuery());
  const { data: settings = DEFAULT_PLATFORM_SETTINGS } = useQuery(platformSettingsQuery());
  const [filter, setFilter] = useState<"all" | MpesaTransaction["status"]>("all");

  const stats = useMemo(() => {
    const succeeded = tx.filter((t) => t.status === "success");
    const revenue = succeeded.reduce((sum, t) => sum + Number(t.amount_ksh || 0), 0);
    const pending = tx.filter((t) => t.status === "pending").length;
    const failed = tx.filter((t) => t.status === "failed" || t.status === "cancelled").length;
    return { revenue, succeededCount: succeeded.length, pending, failed };
  }, [tx]);

  const filtered = filter === "all" ? tx : tx.filter((t) => t.status === filter);

  return (
    <AppPage
      title="Subscriptions & Billing"
      intro="Verified M-Pesa Daraja transaction ledger and active Premium plan configuration."
      action={
        <Button asChild variant="outline" size="sm">
          <Link to="/admin/settings">
            <Settings2 className="mr-1.5 size-4" /> Edit Plan Price ({formatKsh(settings.premium_price_ksh)})
          </Link>
        </Button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Verified Revenue"
          value={formatKsh(stats.revenue)}
          tone="emerald"
          icon={TrendingUp}
        />
        <StatCard
          label="Successful Payments"
          value={stats.succeededCount}
          tone="blue"
          icon={CreditCard}
        />
        <StatCard label="Pending Verification" value={stats.pending} tone="amber" />
        <StatCard label="Failed / Cancelled" value={stats.failed} tone="purple" />
      </div>

      <div className="flex flex-wrap gap-2">
        {(["all", "success", "pending", "failed", "cancelled"] as const).map((status) => (
          <Button
            key={status}
            size="sm"
            variant={filter === status ? "hero" : "outline"}
            onClick={() => setFilter(status)}
          >
            <span className="capitalize">{status}</span> (
            {status === "all" ? tx.length : tx.filter((t) => t.status === status).length})
          </Button>
        ))}
      </div>

      <Panel
        title="M-Pesa Transaction Ledger"
        intro={`Current plan: ${formatKsh(settings.premium_price_ksh)} for ${settings.premium_duration_days} days.`}
      >
        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading transactions…</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No M-Pesa transactions recorded"
            description="Only backend-verified Safaricom Daraja STK Push transactions appear here. No simulated records are generated."
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(row.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.phone_number}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {row.mpesa_receipt_number ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium tabular-nums">
                      {formatKsh(row.amount_ksh)}
                    </TableCell>
                    <TableCell className="tabular-nums">{row.duration_days}d</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={TX_BADGE[row.status]}>
                        {row.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                      {row.result_desc ?? "—"}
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
