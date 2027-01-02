import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Check, Copy, Crown, Receipt, ShieldCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel } from "@/components/app/parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { appHead } from "@/lib/app-head";
import {
  getStudentManualPaymentData,
  normalizeKenyanPhone,
  submitManualPayment,
} from "@/lib/manual-mpesa.functions";
import type { ManualPayment, ManualPaymentReceipt } from "@/lib/manual-mpesa.functions";
import { formatKsh } from "@/lib/platform-queries";
import { PaymentReceipt } from "@/components/app/payment-receipt";

export const Route = createFileRoute("/_authenticated/premium")({
  staticData: { sitemap: false },
  head: () => appHead("M-Pesa Payments", "Pay by M-Pesa Send Money and submit for manual verification."),
  component: PremiumPage,
});

const STATUS_CLASS: Record<ManualPayment["status"], string> = {
  pending: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  approved: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  rejected: "border-destructive/40 bg-destructive/15 text-destructive",
  refunded: "border-destructive/40 bg-destructive/15 text-destructive",
  reversed: "border-destructive/40 bg-destructive/15 text-destructive",
};

function PremiumPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["manual-mpesa", "student"],
    queryFn: getStudentManualPaymentData,
    retry: false,
  });
  const settings = data?.settings ?? null;
  const plans = data?.plans.filter((plan) => plan.is_active) ?? [];
  const recipientNumber = settings?.recipient_number.trim() ?? "";
  const paymentMethodAvailable = Boolean(
    settings &&
      recipientNumber &&
      settings.available_methods.includes("M-Pesa Send Money"),
  );
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [transactionCode, setTransactionCode] = useState("");
  const [amount, setAmount] = useState("");
  const [senderPhone, setSenderPhone] = useState("");
  const [description, setDescription] = useState("");
  const [copied, setCopied] = useState(false);
  const [receipt, setReceipt] = useState<ManualPaymentReceipt | null>(null);

  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) ?? plans[0];
  const payments = data?.payments ?? [];
  const [autoFilledPlanId, setAutoFilledPlanId] = useState("");
  const backendErrorMessage =
    error instanceof Error
      ? error.message
      : error
        ? "Could not load manual payment details."
        : data?.backendError ?? null;
  const submitDisabledReason = isLoading
    ? "Loading active plans and recipient details…"
    : error || !settings
      ? "Payment settings could not be loaded yet."
      : plans.length === 0
        ? "No active subscription plan exists yet. Activate a plan in Admin > Settings or SQL."
        : !recipientNumber
          ? "No M-Pesa recipient number is configured in manual_mpesa_settings."
          : !settings.available_methods.includes("M-Pesa Send Money")
            ? "M-Pesa Send Money is turned off in manual_mpesa_settings."
            : null;

  useEffect(() => {
    if (selectedPlan && selectedPlan.id !== autoFilledPlanId) {
      setAmount(String(selectedPlan.price_ksh));
      setAutoFilledPlanId(selectedPlan.id);
    }
  }, [autoFilledPlanId, selectedPlan]);

  const submit = useMutation({
    mutationFn: submitManualPayment,
    onSuccess: async (payment) => {
      setTransactionCode("");
      setAmount("");
      setSenderPhone("");
      setDescription("");
      await queryClient.invalidateQueries({ queryKey: ["manual-mpesa"] });
      toast.success(`Payment submitted. Reference: ${payment.payment_reference}`);
    },
    onError: (submitError: Error) => toast.error(submitError.message),
  });

  async function copyNumber() {
    if (!recipientNumber) return;
    try {
      await navigator.clipboard.writeText(recipientNumber);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the recipient number. Please copy it manually.");
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPlan) {
      toast.error("There are no active subscription plans available.");
      return;
    }
    const normalizedCode = transactionCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{8,12}$/.test(normalizedCode)) {
      toast.error("Enter a valid M-Pesa transaction code (8–12 letters or digits).");
      return;
    }
    const normalizedPhone = normalizeKenyanPhone(senderPhone);
    if (!normalizedPhone) {
      toast.error("Enter a valid Kenyan M-Pesa phone number (e.g. 0712345678 or 254712345678).");
      return;
    }
    const amountKsh = Number(amount);
    if (!Number.isSafeInteger(amountKsh) || amountKsh <= 0) {
      toast.error("Enter the amount you sent in whole Kenyan shillings.");
      return;
    }
    if (amountKsh !== selectedPlan.price_ksh) {
      toast.error(
        `Amount must match the selected ${selectedPlan.name} price (${formatKsh(selectedPlan.price_ksh)}).`,
      );
      return;
    }
    submit.mutate({
      transactionCode: normalizedCode,
      amountKsh,
      senderPhone: normalizedPhone,
      planId: selectedPlan.id,
      description: description.trim(),
    });
  }

  return (
    <AppPage
      title="M-Pesa subscription payment"
      intro="Pay with M-Pesa Send Money. Every submission stays pending until an administrator manually verifies the transaction."
    >
      {backendErrorMessage ? (
        <Panel title={error ? "Payment service unavailable" : "Payment verification service warning"}>
          <p className="break-words text-sm text-destructive">{backendErrorMessage}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {error
              ? "Payment recipient details are hidden until live data responds so you never send money to an unverified number."
              : "Live plans and recipient details were loaded directly from your database. Submitting a payment still runs through the manual-mpesa Edge Function."}
          </p>
          <div className="mt-4">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              {isFetching ? "Retrying…" : "Retry"}
            </Button>
          </div>
        </Panel>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <Panel title="Choose a subscription" subtitle="Select an available CBC NEXUS plan">
          {isLoading ? (
            <p className="py-5 text-sm text-muted-foreground">Loading subscription plans…</p>
          ) : plans.length === 0 ? (
            <EmptyState icon={Crown} title="No active plans available">
              Please check back later or contact an administrator.
            </EmptyState>
          ) : (
            <div className="grid gap-3">
              {plans.map((plan) => {
                const active = selectedPlan?.id === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(plan.id);
                      setAutoFilledPlanId(plan.id);
                      setAmount(String(plan.price_ksh));
                    }}
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      active
                        ? "border-lilac bg-lilac/10 shadow-glow"
                        : "border-border bg-background/40 hover:border-lilac/50"
                    }`}
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span>
                        <span className="block font-semibold">{plan.name}</span>
                        {plan.description ? (
                          <span className="mt-1 block text-sm text-muted-foreground">{plan.description}</span>
                        ) : null}
                      </span>
                      {active ? <Check className="size-5 text-lilac" aria-label="Selected" /> : null}
                    </span>
                    <span className="mt-3 block font-display text-2xl font-bold tabular-nums">
                      {formatKsh(plan.price_ksh)}
                      <span className="ml-2 text-xs font-medium text-muted-foreground">
                        · {plan.duration_days} days
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel title="Pay by M-Pesa Send Money" subtitle="Never share your M-Pesa PIN with anyone">
          {isLoading ? (
            <p className="py-5 text-sm text-muted-foreground">Loading M-Pesa recipient details…</p>
          ) : error || !settings ? (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              Recipient number and name could not be loaded. Use Retry above after resolving the payment service error.
            </p>
          ) : paymentMethodAvailable ? (
            <>
              <ol className="grid gap-2.5 text-sm text-muted-foreground">
                {settings.instructions.map((instruction, index) => (
                  <li key={`${instruction}-${index}`} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-lilac/15 text-xs font-semibold text-lilac">
                      {index + 1}
                    </span>
                    <span className="pt-0.5">{instruction.replace("shown below", recipientNumber)}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-5 rounded-xl border border-border bg-background/60 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Send money to</p>
                {settings.recipient_name ? (
                  <p className="mt-1 text-sm font-medium">{settings.recipient_name}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xl font-bold tracking-wide">{recipientNumber}</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => void copyNumber()}>
                    {copied ? <Check className="mr-1.5 size-4" /> : <Copy className="mr-1.5 size-4" />}
                    {copied ? "Copied" : "Copy number"}
                  </Button>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Confirm the registered recipient name in M-Pesa before sending.
                </p>
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-amber-accent/30 bg-amber-accent/10 p-4 text-sm text-amber-accent">
              {recipientNumber
                ? "M-Pesa Send Money is temporarily unavailable. Contact an administrator for assistance."
                : "M-Pesa recipient number and payment method have not been configured by an administrator yet."}
            </p>
          )}
        </Panel>
      </div>

      <Panel title="Submit payment for verification" subtitle="Your account is identified from your active sign-in">
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="mpesa-plan">Subscription plan</Label>
            <select
              id="mpesa-plan"
              value={selectedPlan?.id ?? ""}
              onChange={(event) => {
                const plan = plans.find((item) => item.id === event.target.value);
                setSelectedPlanId(event.target.value);
                if (plan) {
                  setAutoFilledPlanId(plan.id);
                  setAmount(String(plan.price_ksh));
                }
              }}
              required
              disabled={plans.length === 0}
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
            >
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} · {formatKsh(plan.price_ksh)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="mpesa-amount">Amount sent (KES)</Label>
            <Input
              id="mpesa-amount"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
              className="bg-background/60 tabular-nums"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="mpesa-code">M-Pesa transaction code</Label>
            <Input
              id="mpesa-code"
              value={transactionCode}
              onChange={(event) => setTransactionCode(event.target.value.toUpperCase())}
              autoCapitalize="characters"
              autoComplete="off"
              maxLength={12}
              minLength={8}
              pattern="[A-Za-z0-9]{8,12}"
              placeholder="e.g. QWE1234567"
              required
              className="bg-background/60 font-mono uppercase"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="mpesa-sender-phone">Sender’s M-Pesa phone number</Label>
            <Input
              id="mpesa-sender-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={senderPhone}
              onChange={(event) => setSenderPhone(event.target.value)}
              placeholder="07XX XXX XXX"
              required
              className="bg-background/60"
            />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="mpesa-description">Payment description (optional)</Label>
            <Textarea
              id="mpesa-description"
              rows={2}
              maxLength={240}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Optional note for the administrator"
              className="bg-background/60"
            />
          </div>
          <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              type="submit"
              variant="hero"
              disabled={submit.isPending || Boolean(submitDisabledReason)}
            >
              {submit.isPending ? "Submitting…" : "Submit for verification"}
            </Button>
            {submitDisabledReason ? (
              <p className="text-xs text-amber-accent">{submitDisabledReason}</p>
            ) : (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 text-emerald-accent" aria-hidden />
                Access is not activated from a submitted transaction code.
              </p>
            )}
          </div>
        </form>
      </Panel>

      <Panel title="Payment history" subtitle="Manual verification status and decisions">
        {payments.length === 0 ? (
          <EmptyState icon={Receipt} title="No payment submissions yet">
            Submitted payments and their administrator decisions will appear here.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-3 py-2">Submitted</th>
                  <th className="px-3 py-2">Reference / transaction</th>
                  <th className="px-3 py-2">Plan</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Decision details</th>
                  <th className="px-3 py-2">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-border/70">
                    <td className="whitespace-nowrap px-3 py-3">
                      {format(new Date(payment.created_at), "d MMM yyyy, HH:mm")}
                    </td>
                    <td className="px-3 py-3">
                      <span className="block font-mono text-xs">{payment.payment_reference}</span>
                      <span className="text-xs text-muted-foreground">{payment.transaction_code}</span>
                    </td>
                    <td className="px-3 py-3">{payment.plan_name ?? "Subscription"}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums">
                      {formatKsh(payment.amount_ksh)}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant="outline" className={STATUS_CLASS[payment.status]}>
                        {payment.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="max-w-xs px-3 py-3 text-xs text-muted-foreground">
                      {payment.reversal_reason
                        ? payment.reversal_reason
                        : payment.approved_at
                        ? `Approved ${format(new Date(payment.approved_at), "d MMM yyyy")}`
                        : payment.rejection_reason ?? "Awaiting administrator verification"}
                    </td>
                    <td className="px-3 py-3">
                      {payment.receipt ? (
                        <Button size="sm" variant="outline" onClick={() => setReceipt(payment.receipt ?? null)}>
                          View receipt
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Dialog open={Boolean(receipt)} onOpenChange={(open) => !open && setReceipt(null)}>
        <DialogContent className="max-h-[95vh] overflow-y-auto bg-panel sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Verified digital receipt</DialogTitle>
            <DialogDescription>Receipt details are generated by the administrator approval record and cannot be edited.</DialogDescription>
          </DialogHeader>
          {receipt ? <PaymentReceipt receipt={receipt} /> : null}
        </DialogContent>
      </Dialog>
    </AppPage>
  );
}
