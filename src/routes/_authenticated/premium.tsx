import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Check, Crown, Receipt, ShieldCheck, Smartphone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { appHead } from "@/lib/app-head";
import {
  checkMpesaStkStatus,
  getMpesaConfigStatus,
  initiateMpesaStkPush,
} from "@/lib/mpesa.functions";
import {
  DEFAULT_PLATFORM_SETTINGS,
  formatKsh,
  mpesaTransactionsQuery,
  platformSettingsQuery,
} from "@/lib/platform-queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/premium")({
  staticData: { sitemap: false },
  head: () => appHead("Premium Membership — KSh 100", "Upgrade with verified M-Pesa payment."),
  component: PremiumPage,
});

const FREE_FEATURES = [
  "Basic CBC learning materials",
  "Selected quizzes & assessments",
  "Standard NEXUS AI access",
  "Basic progress analytics",
];

const PREMIUM_FEATURES = [
  "Expanded NEXUS AI tutoring & quizzes",
  "Full Digital Library access",
  "Premium teacher video lessons & packs",
  "Advanced subject & strand analytics",
  "Expanded offline downloads",
  "Verified Premium member badge",
];

function PremiumPage() {
  const { previewMode } = Route.useRouteContext();
  const configured = !previewMode && isSupabaseConfigured();
  const queryClient = useQueryClient();

  const { data: settings = DEFAULT_PLATFORM_SETTINGS } = useQuery({
    ...platformSettingsQuery(),
    enabled: configured,
  });
  const { data: transactions = [] } = useQuery({
    ...mpesaTransactionsQuery(),
    enabled: configured,
  });
  const { data: mpesaCfg } = useQuery({
    queryKey: ["mpesa-config-status"],
    queryFn: () => getMpesaConfigStatus(),
    enabled: configured,
  });

  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingReference, setPendingReference] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const price = 100;
  const durationDays = settings.premium_duration_days;

  async function onPay(event: FormEvent) {
    event.preventDefault();
    setStatusMessage(null);
    setBusy(true);
    try {
      const idempotencyKey = crypto.randomUUID();
      const res = await initiateMpesaStkPush({
        data: { phoneNumber: phone, idempotencyKey },
      });
      if (!res.ok) {
        setStatusMessage(res.error);
        toast.error(res.error);
        return;
      }
      setPendingReference(res.reference);
      setStatusMessage(`Check your phone to approve the M-Pesa payment. ${res.customerMessage}`);
      toast.success("Check your phone to complete the M-Pesa payment.");
    } catch {
      const msg = "Could not start the M-Pesa payment. Please check the number and try again.";
      setStatusMessage(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function verifyPending() {
    if (!pendingReference) return;
    setBusy(true);
    try {
      const res = await checkMpesaStkStatus({ data: { reference: pendingReference } });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setStatusMessage(`${res.status.toUpperCase()}: ${res.resultDesc}`);
      if (res.status === "success") {
        toast.success("Payment confirmed. Premium access is active.");
        setPendingReference(null);
        await queryClient.invalidateQueries({ queryKey: ["mpesa-transactions"] });
      } else if (res.status === "pending") {
        toast.info("Still waiting for M-Pesa confirmation.");
      } else {
        toast.error(res.resultDesc);
        setPendingReference(null);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppPage
      title="Premium Membership"
      intro={`Unlock expanded NEXUS AI tutoring, full Digital Library resources, and offline study packs for ${formatKsh(price)}.`}
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Free Membership" subtitle="Included with every CBC NEXUS account">
          <p className="font-display text-3xl font-bold tabular-nums">KSh 0</p>
          <ul className="mt-5 grid gap-2.5 text-sm text-muted-foreground">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-center gap-2.5">
                <Check className="size-4 shrink-0 text-emerald-accent" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
        </Panel>

        <section className="kpi-purple flex flex-col justify-between rounded-2xl border p-6 shadow-glow">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold">
                <Crown className="size-5 text-amber-accent" aria-hidden />
                Premium Membership
              </h2>
              <span className="text-xs font-medium text-cyan-accent">
                Duration: {durationDays} days (configurable)
              </span>
            </div>
            <p className="mt-3 font-display text-4xl font-bold tabular-nums">
              {formatKsh(price)}
            </p>
            <ul className="mt-5 grid gap-2.5 text-sm text-foreground/90">
              {PREMIUM_FEATURES.map((f) => (
                <li key={f} className="flex items-center gap-2.5">
                  <Check className="size-4 shrink-0 text-cyan-accent" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={(e) => void onPay(e)} className="mt-6 grid gap-3 border-t border-border/70 pt-5">
            <div className="grid gap-1.5">
              <Label htmlFor="mpesa-phone" className="flex items-center gap-1.5 text-sm">
                <Smartphone className="size-4 text-emerald-accent" aria-hidden />
                M-Pesa Phone Number
              </Label>
              <Input
                id="mpesa-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0712 345 678"
                required
                className="rounded-xl bg-background/70"
              />
            </div>

            {statusMessage ? (
              <p className="rounded-xl border border-border bg-background/60 px-3 py-2 text-xs text-foreground/90">
                {statusMessage}
              </p>
            ) : null}

            {!mpesaCfg?.configured && mpesaCfg ? (
              <p className="text-xs text-amber-accent">
                Server setup required for live Paystack M-Pesa: add{" "}
                <span className="font-mono">{mpesaCfg.missingVars.join(", ")}</span> in Settings &gt; Secrets.
                Payments are never simulated or activated without a signature-verified Paystack webhook and
                transaction check.
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                disabled={busy || Boolean(pendingReference)}
                className="flex-1 rounded-xl bg-gradient-brand shadow-glow"
              >
                {busy
                  ? "Processing…"
                  : pendingReference
                    ? "Check your phone"
                    : `Upgrade to Premium · ${formatKsh(price)}`}
              </Button>
              {pendingReference ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void verifyPending()}
                  className="rounded-xl"
                >
                  Verify Payment
                </Button>
              ) : null}
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-emerald-accent" aria-hidden />
              Verified with Paystack before Premium is activated.
            </p>
          </form>
        </section>
      </div>

      <Panel title="Payment History & Receipts" subtitle="Every M-Pesa transaction linked to your account">
        {transactions.length === 0 ? (
          <EmptyState icon={Receipt} title="No transactions yet">
            Completed, pending, failed, and cancelled M-Pesa payments will appear here with reference numbers.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Paystack Reference</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="tabular-nums">
                      {format(new Date(t.created_at), "d MMM yyyy, HH:mm")}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{t.phone_number}</TableCell>
                    <TableCell className="font-semibold tabular-nums">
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
                      {t.checkout_request_id || t.mpesa_receipt_number || "—"}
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
