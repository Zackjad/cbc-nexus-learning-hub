import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  BadgeCheck,
  BookOpen,
  ClipboardList,
  CreditCard,
  GraduationCap,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";

import { AppError, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { adminOverviewQuery } from "@/lib/admin-queries";
import { appHead } from "@/lib/app-head";
import { GRADES } from "@/lib/auth-schemas";
import {
  curriculumSubjectsQuery,
  dynamicDb,
  formatKsh,
  mpesaTransactionsQuery,
  platformSettingsQuery,
  resourcesQuery,
  verificationsQuery,
} from "@/lib/platform-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  staticData: { sitemap: false },
  head: () => appHead("Admin Overview", "Platform analytics, moderation, curriculum, and M-Pesa billing."),
  errorComponent: () => <AppError message="We could not load the admin overview." />,
  component: AdminOverview,
});

function AdminOverview() {
  const { isAdmin, previewMode } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const configured = !previewMode && isSupabaseConfigured() && isAdmin;

  const { data: overview } = useQuery({ ...adminOverviewQuery(), enabled: configured });
  const { data: resources = [] } = useQuery({ ...resourcesQuery(), enabled: configured });
  const { data: verifications = [] } = useQuery({ ...verificationsQuery(), enabled: configured });
  const { data: subjects = [] } = useQuery({ ...curriculumSubjectsQuery(), enabled: configured });
  const { data: transactions = [] } = useQuery({ ...mpesaTransactionsQuery(), enabled: configured });
  const { data: settings } = useQuery({ ...platformSettingsQuery(), enabled: configured });

  const [modTab, setModTab] = useState<"pending" | "approved" | "rejected">("pending");

  const pendingReviews = resources.filter((r) => r.status === "pending");
  const filteredResources = resources.filter((r) => r.status === modTab);
  const verifiedTeachersCount = verifications.filter((v) => v.status === "approved").length;
  const pendingVerifications = verifications.filter((v) => v.status === "pending").length;

  const successfulTx = transactions.filter((t) => t.status === "success");
  const monthlyRevenue = successfulTx.reduce((sum, t) => sum + t.amount_ksh, 0);

  const revenueChartData =
    overview?.signups.slice(-12).map((d) => ({
      day: format(new Date(`${d.day}T00:00:00`), "d MMM"),
      signups: d.count,
    })) ?? [];

  async function moderate(id: string, nextStatus: "approved" | "rejected") {
    if (!configured) {
      toast.info("Connect Supabase to persist content moderation decisions.");
      return;
    }
    const { error } = await dynamicDb()
      .from("learning_resources")
      .update({ status: nextStatus, moderated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      toast.error("Could not update resource status.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["learning-resources"] });
    toast.success(`Resource ${nextStatus}.`);
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid gap-5">
        {/* Top 4 KPI Cards (Screenshot 1) */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Learners"
            value={(overview?.students ?? 0).toLocaleString("en-KE")}
            sublabel={`${overview?.users ?? 0} total registered users`}
            icon={GraduationCap}
            tone="blue"
          />
          <StatCard
            label="Verified Teachers"
            value={verifiedTeachersCount}
            sublabel={`${pendingVerifications} pending verification`}
            icon={BadgeCheck}
            tone="purple"
          />
          <StatCard
            label="Pending Reviews"
            value={pendingReviews.length}
            sublabel={pendingReviews.length > 0 ? "Requires action" : "Queue is clear"}
            icon={ClipboardList}
            tone="amber"
          />
          <StatCard
            label="Monthly Revenue"
            value={formatKsh(monthlyRevenue)}
            sublabel={`Premium plan: ${formatKsh(settings?.premium_price_ksh ?? 100)} / ${settings?.premium_duration_days ?? 30}d`}
            icon={TrendingUp}
            tone="emerald"
          />
        </div>

        {/* Content Moderation Queue + Curriculum Management */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
          <Panel
            title="Content Moderation Queue"
            subtitle="Review uploaded lessons, notes, and videos from teachers"
            action={
              <Link to="/admin/moderation" className="text-xs font-medium text-cyan-accent hover:underline">
                Full Queue
              </Link>
            }
          >
            <div className="mb-4 flex gap-4 border-b border-border/80">
              {(["pending", "approved", "rejected"] as const).map((tab) => {
                const count = resources.filter((r) => r.status === tab).length;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setModTab(tab)}
                    className={cn(
                      "border-b-2 pb-2.5 text-xs font-semibold capitalize transition-colors",
                      modTab === tab
                        ? "border-accent-strong text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab} ({count})
                  </button>
                );
              })}
            </div>

            {filteredResources.length === 0 ? (
              <EmptyState icon={ClipboardList} title={`No ${modTab} resources`}>
                Teacher uploads awaiting moderation will appear here automatically.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Subject</TableHead>
                      <TableHead>Grade</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredResources.slice(0, 6).map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.title}</TableCell>
                        <TableCell className="text-muted-foreground">{r.subject}</TableCell>
                        <TableCell>Grade {r.grade}</TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                          {format(new Date(r.created_at), "d MMM yyyy")}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            {r.status !== "approved" ? (
                              <Button
                                size="sm"
                                className="h-7 rounded-lg bg-emerald-accent/20 text-xs text-emerald-accent hover:bg-emerald-accent/30"
                                onClick={() => void moderate(r.id, "approved")}
                              >
                                Approve
                              </Button>
                            ) : null}
                            {r.status !== "rejected" ? (
                              <Button
                                size="sm"
                                className="h-7 rounded-lg bg-destructive/20 text-xs text-destructive hover:bg-destructive/30"
                                onClick={() => void moderate(r.id, "rejected")}
                              >
                                Reject
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Panel>

          <Panel
            title="Curriculum Management"
            subtitle="Grades 6–12 CBC Strands"
            action={
              <Link to="/admin/curriculum" className="text-xs font-medium text-cyan-accent hover:underline">
                Configure
              </Link>
            }
          >
            <ul className="divide-y divide-border/70">
              {GRADES.map((g) => {
                const count = subjects.filter((s) => s.grade === g).length;
                return (
                  <li key={g} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="flex items-center gap-3">
                      <BookOpen className="size-4 text-lilac" aria-hidden />
                      <span className="text-sm font-medium">Grade {g}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {count} {count === 1 ? "subject" : "subjects"}
                      </span>
                      <Button asChild size="sm" variant="outline" className="h-7 rounded-lg text-xs">
                        <Link to="/admin/curriculum">Manage</Link>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>

        {/* Bottom Row: Activity/Revenue Trend + Recent M-Pesa Transactions */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <Panel
            title="Registrations & Growth Trend"
            subtitle="Verified daily activity over the last 12 days"
          >
            {revenueChartData.length === 0 ? (
              <EmptyState icon={TrendingUp} title="No trend data yet">
                Once learners and teachers register in the database, the live growth curve will render here.
              </EmptyState>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueChartData}>
                    <defs>
                      <linearGradient id="adminTrendStroke" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#3B82F6" />
                        <stop offset="50%" stopColor="#A855F7" />
                        <stop offset="100%" stopColor="#22D3EE" />
                      </linearGradient>
                      <linearGradient id="adminTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="day" tick={{ fill: "#A1A1AA", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#A1A1AA", fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#110E26",
                        border: "1px solid rgba(34,211,238,0.35)",
                        borderRadius: "12px",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="signups"
                      name="New accounts"
                      stroke="url(#adminTrendStroke)"
                      strokeWidth={2.5}
                      fill="url(#adminTrendFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </Panel>

          <Panel
            title="Recent M-Pesa Transactions"
            action={
              <Link to="/admin/billing" className="text-xs font-medium text-cyan-accent hover:underline">
                View All
              </Link>
            }
          >
            {transactions.length === 0 ? (
              <EmptyState icon={CreditCard} title="No transactions recorded">
                Verified M-Pesa payments ({formatKsh(settings?.premium_price_ksh ?? 100)} Premium) will appear here.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Ref</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.slice(0, 5).map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="whitespace-nowrap text-xs tabular-nums">
                          {format(new Date(t.created_at), "d MMM yyyy")}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs font-semibold tabular-nums">
                          {formatKsh(t.amount_ksh)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-xs font-semibold capitalize",
                            t.status === "success"
                              ? "text-emerald-accent"
                              : t.status === "pending"
                                ? "text-amber-accent"
                                : "text-destructive",
                          )}
                        >
                          {t.status}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {t.mpesa_receipt_number || "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
