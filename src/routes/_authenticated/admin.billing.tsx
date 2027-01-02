import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import {
  CheckCircle2,
  CreditCard,
  Eye,
  Receipt,
  Search,
  Settings2,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppPage, EmptyState, Panel, StatCard } from "@/components/app/parts";
import { PaymentReceipt } from "@/components/app/payment-receipt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { appHead } from "@/lib/app-head";
import {
  getAdminManualPaymentData,
  recordManualPaymentReversal,
  reviewManualPayment,
} from "@/lib/manual-mpesa.functions";
import type { ManualPayment, ManualPaymentReceipt } from "@/lib/manual-mpesa.functions";
import { formatKsh } from "@/lib/platform-queries";

export const Route = createFileRoute("/_authenticated/admin/billing")({
  staticData: { sitemap: false },
  head: () =>
    appHead(
      "Manual M-Pesa Payments",
      "Review student Send Money submissions and verify transactions.",
    ),
  component: AdminBillingPage,
});

type PaymentFilter = "all" | ManualPayment["status"];

const STATUS_CLASS: Record<ManualPayment["status"], string> = {
  pending: "border-amber-accent/40 bg-amber-accent/15 text-amber-accent",
  approved: "border-emerald-accent/40 bg-emerald-accent/15 text-emerald-accent",
  rejected: "border-destructive/40 bg-destructive/15 text-destructive",
  refunded: "border-destructive/40 bg-destructive/15 text-destructive",
  reversed: "border-destructive/40 bg-destructive/15 text-destructive",
};

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/40 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-1 break-words text-sm font-medium ${mono ? "font-mono" : ""}`}>{value}</dd>
    </div>
  );
}

function AdminBillingPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["manual-mpesa", "admin"],
    queryFn: getAdminManualPaymentData,
    retry: false,
  });

  const payments = useMemo(() => data?.payments ?? [], [data?.payments]);
  const backendErrorMessage =
    error instanceof Error
      ? error.message
      : error
        ? "Could not load manual payments."
        : data?.backendError ?? null;

  const [filter, setFilter] = useState<PaymentFilter>("pending");
  const [search, setSearch] = useState("");
  const [details, setDetails] = useState<ManualPayment | null>(null);
  const [receipt, setReceipt] = useState<ManualPaymentReceipt | null>(null);
  const [approving, setApproving] = useState<ManualPayment | null>(null);
  const [rejecting, setRejecting] = useState<ManualPayment | null>(null);
  const [reversing, setReversing] = useState<ManualPayment | null>(null);
  const [reversalStatus, setReversalStatus] = useState<"refunded" | "reversed">("refunded");
  const [reversalReason, setReversalReason] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  const summary = useMemo(() => {
    const approved = payments.filter((payment) => payment.status === "approved");
    return {
      total: payments.length,
      pending: payments.filter((payment) => payment.status === "pending").length,
      approved: approved.length,
      rejected: payments.filter((payment) => payment.status === "rejected").length,
      revenue: approved.reduce(
        (sum, payment) => sum + Number(payment.verified_amount_ksh ?? payment.amount_ksh),
        0,
      ),
    };
  }, [payments]);

  const review = useMutation({
    mutationFn: reviewManualPayment,
    onSuccess: async (payment) => {
      setApproving(null);
      setRejecting(null);
      setRejectionReason("");
      setDetails(null);
      await queryClient.invalidateQueries({ queryKey: ["manual-mpesa"] });
      toast.success(
        payment.status === "approved"
          ? "Payment approved and subscription activated."
          : "Payment rejected.",
      );
    },
    onError: (reviewError: Error) => toast.error(reviewError.message),
  });

  const recordReversal = useMutation({
    mutationFn: recordManualPaymentReversal,
    onSuccess: async (payment) => {
      setReversing(null);
      setReversalReason("");
      await queryClient.invalidateQueries({ queryKey: ["manual-mpesa"] });
      toast.success(`Payment marked ${payment.status}. Original receipt retained.`);
    },
    onError: (reversalError: Error) => toast.error(reversalError.message),
  });

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return payments.filter((payment) => {
      const matchesStatus = filter === "all" || payment.status === filter;
      const haystack = [
        payment.payment_reference,
        payment.transaction_code,
        payment.sender_phone,
        payment.student_name ?? "",
        payment.student_username ?? "",
        payment.student_id,
        payment.plan_name ?? "",
        payment.receipt?.receipt_number ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return matchesStatus && (!needle || haystack.includes(needle));
    });
  }, [filter, payments, search]);

  function confirmApprove() {
    if (!approving) return;
    review.mutate({ paymentId: approving.id, decision: "approve" });
  }

  function reject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejecting) return;
    review.mutate({
      paymentId: rejecting.id,
      decision: "reject",
      rejectionReason: rejectionReason.trim(),
    });
  }

  function submitReversal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reversing) return;
    recordReversal.mutate({
      paymentId: reversing.id,
      reversalStatus,
      reason: reversalReason.trim(),
    });
  }

  return (
    <AppPage
      title="Manual M-Pesa Payments"
      intro="Compare each submission with actual M-Pesa transaction records before approving or rejecting it. Only admins in user_roles can approve, reject, or reverse."
      action={
        <Button asChild size="sm" variant="outline">
          <Link to="/admin/settings">
            <Settings2 className="mr-1.5 size-4" /> Payment settings
          </Link>
        </Button>
      }
    >
      {backendErrorMessage ? (
        <Panel title={error ? "Manual payment backend error" : "Payment RPC setup required"}>
          <p className="break-words text-sm text-destructive">{backendErrorMessage}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {error
              ? "Payment records and approvals are paused until the database RPC responds successfully."
              : "Showing live payment history directly from your database. Run docs/manual-mpesa-rpc.sql in the Supabase SQL Editor to enable approvals, rejections, and reversals."}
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Total submissions" value={summary.total} icon={Receipt} tone="blue" />
        <StatCard label="Pending" value={summary.pending} icon={CreditCard} tone="amber" />
        <StatCard label="Approved" value={summary.approved} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Rejected" value={summary.rejected} icon={XCircle} tone="purple" />
        <StatCard
          label="Verified revenue"
          value={formatKsh(summary.revenue)}
          icon={TrendingUp}
          tone="cyan"
        />
      </div>

      <Panel
        title="Payment verification queue"
        subtitle="Review the transaction against M-Pesa records; submitted details alone are not verification"
      >
        <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search payments"
              placeholder="Search reference, transaction code, student, phone, or plan"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["all", "pending", "approved", "rejected", "refunded", "reversed"] as const).map(
              (status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={filter === status ? "hero" : "outline"}
                  onClick={() => setFilter(status)}
                >
                  {status === "all" ? "All" : status.toUpperCase()} (
                  {status === "all"
                    ? payments.length
                    : payments.filter((payment) => payment.status === status).length}
                  )
                </Button>
              ),
            )}
          </div>
        </div>

        {isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Loading payment history…</p>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Receipt} title="No matching payment submissions">
            New student submissions remain pending until an administrator checks the M-Pesa records.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-3 py-2">Student</th>
                  <th className="px-3 py-2">M-Pesa transaction</th>
                  <th className="px-3 py-2">Amount / sender</th>
                  <th className="px-3 py-2">Subscription</th>
                  <th className="px-3 py-2">Submitted</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Receipt</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((payment) => (
                  <tr key={payment.id} className="border-b border-border/70 align-top">
                    <td className="px-3 py-3">
                      <span className="block font-medium">{payment.student_name || "Student"}</span>
                      <span className="block text-xs text-muted-foreground">
                        @{payment.student_username || "—"}
                      </span>
                      <span className="block font-mono text-[10px] text-muted-foreground">
                        {payment.student_id}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block font-mono font-semibold">
                        {payment.transaction_code}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {payment.payment_reference}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block font-semibold tabular-nums">
                        {formatKsh(payment.amount_ksh)}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {payment.sender_phone}
                      </span>
                    </td>
                    <td className="px-3 py-3">{payment.plan_name ?? "Subscription"}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs">
                      {format(new Date(payment.created_at), "d MMM yyyy, HH:mm")}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant="outline" className={STATUS_CLASS[payment.status]}>
                        {payment.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-3 py-3">
                      {payment.receipt ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setReceipt(payment.receipt ?? null)}
                        >
                          {payment.receipt.receipt_number}
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not issued</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => setDetails(payment)}>
                          <Eye className="mr-1 size-3.5" /> View details
                        </Button>
                        {payment.status === "pending" ? (
                          <>
                            <Button
                              size="sm"
                              className="bg-emerald-accent/20 text-emerald-accent hover:bg-emerald-accent/30"
                              disabled={review.isPending}
                              onClick={() => setApproving(payment)}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              className="bg-destructive/15 text-destructive hover:bg-destructive/25"
                              disabled={review.isPending}
                              onClick={() => {
                                setRejectionReason("");
                                setRejecting(payment);
                              }}
                            >
                              Reject
                            </Button>
                          </>
                        ) : null}
                        {payment.status === "approved" && payment.receipt?.current_status === "PAID" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={recordReversal.isPending}
                            onClick={() => {
                              setReversalStatus("refunded");
                              setReversalReason("");
                              setReversing(payment);
                            }}
                          >
                            Record refund / reversal
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Dialog open={Boolean(approving)} onOpenChange={(open) => !open && setApproving(null)}>
        <DialogContent className="bg-panel">
          <DialogHeader>
            <DialogTitle>Approve payment</DialogTitle>
            <DialogDescription>
              Confirm you verified this transaction against your actual M-Pesa statement. Approving
              activates the subscription and generates an immutable digital receipt.
            </DialogDescription>
          </DialogHeader>
          {approving ? (
            <div className="grid gap-4">
              <div className="rounded-xl border border-border bg-background/50 p-3 text-sm">
                <p className="font-mono font-semibold">{approving.transaction_code}</p>
                <p className="mt-1 tabular-nums">{formatKsh(approving.amount_ksh)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sender: {approving.sender_phone} · {approving.plan_name ?? "Subscription"}
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={review.isPending}
                  onClick={() => setApproving(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  className="bg-emerald-accent/20 text-emerald-accent hover:bg-emerald-accent/30"
                  disabled={review.isPending}
                  onClick={confirmApprove}
                >
                  {review.isPending ? "Approving…" : "Confirm approval"}
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(details)} onOpenChange={(open) => !open && setDetails(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto bg-panel sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Payment submission details</DialogTitle>
            <DialogDescription>Review the submission and its verification history.</DialogDescription>
          </DialogHeader>
          {details ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail label="Reference" value={details.payment_reference} mono />
              <Detail label="Status" value={details.status.toUpperCase()} />
              <Detail label="Student" value={details.student_name || "Student"} />
              <Detail
                label="Username"
                value={details.student_username ? `@${details.student_username}` : "—"}
              />
              <Detail label="Account ID" value={details.student_id} mono />
              <Detail label="M-Pesa transaction code" value={details.transaction_code} mono />
              <Detail label="Amount sent" value={formatKsh(details.amount_ksh)} />
              <Detail label="Sender phone" value={details.sender_phone} mono />
              <Detail label="Subscription" value={details.plan_name ?? "Subscription"} />
              <Detail
                label="Submitted"
                value={format(new Date(details.created_at), "d MMM yyyy, HH:mm")}
              />
              <Detail
                label="Approval date"
                value={
                  details.approved_at
                    ? format(new Date(details.approved_at), "d MMM yyyy, HH:mm")
                    : "—"
                }
              />
              <Detail
                label="Verified amount"
                value={
                  details.verified_amount_ksh == null
                    ? "—"
                    : formatKsh(details.verified_amount_ksh)
                }
              />
              <Detail label="Rejection reason" value={details.rejection_reason || "—"} />
              <Detail label="Refund / reversal reason" value={details.reversal_reason || "—"} />
              <Detail label="Payment description" value={details.description || "—"} />
              <Detail
                label="Receipt number"
                value={details.receipt?.receipt_number ?? "Not issued"}
                mono
              />
            </dl>
          ) : null}
          {details?.receipt ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setReceipt(details.receipt ?? null)}
            >
              View generated receipt
            </Button>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(rejecting)} onOpenChange={(open) => !open && setRejecting(null)}>
        <DialogContent className="bg-panel">
          <DialogHeader>
            <DialogTitle>Reject payment</DialogTitle>
            <DialogDescription>
              A reason is required and will be included in the student’s payment history and
              notification.
            </DialogDescription>
          </DialogHeader>
          {rejecting ? (
            <form onSubmit={reject} className="grid gap-4">
              <p className="text-sm">
                {rejecting.transaction_code} · {formatKsh(rejecting.amount_ksh)}
              </p>
              <div className="grid gap-2">
                <Label htmlFor="mpesa-rejection-reason">Rejection reason</Label>
                <Textarea
                  id="mpesa-rejection-reason"
                  value={rejectionReason}
                  onChange={(event) => setRejectionReason(event.target.value)}
                  minLength={5}
                  maxLength={500}
                  required
                  rows={4}
                  placeholder="Explain why this payment could not be verified"
                />
              </div>
              <Button
                type="submit"
                variant="destructive"
                disabled={review.isPending || rejectionReason.trim().length < 5}
              >
                {review.isPending ? "Rejecting…" : "Confirm rejection"}
              </Button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reversing)} onOpenChange={(open) => !open && setReversing(null)}>
        <DialogContent className="bg-panel">
          <DialogHeader>
            <DialogTitle>Record payment refund or reversal</DialogTitle>
            <DialogDescription>
              Record only after confirming the payment was reversed or refunded. The issued receipt
              remains in the audit history.
            </DialogDescription>
          </DialogHeader>
          {reversing ? (
            <form onSubmit={submitReversal} className="grid gap-4">
              <p className="text-sm">
                {reversing.receipt?.receipt_number} · {formatKsh(reversing.amount_ksh)}
              </p>
              <div className="grid gap-2">
                <Label htmlFor="mpesa-reversal-status">Updated payment status</Label>
                <select
                  id="mpesa-reversal-status"
                  value={reversalStatus}
                  onChange={(event) => {
                    if (event.target.value === "refunded" || event.target.value === "reversed") {
                      setReversalStatus(event.target.value);
                    }
                  }}
                  className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="refunded">Refunded</option>
                  <option value="reversed">Reversed</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="mpesa-reversal-reason">Audit reason</Label>
                <Textarea
                  id="mpesa-reversal-reason"
                  value={reversalReason}
                  onChange={(event) => setReversalReason(event.target.value)}
                  minLength={5}
                  maxLength={500}
                  required
                  rows={4}
                  placeholder="Describe the verified refund or reversal"
                />
              </div>
              <Button
                type="submit"
                variant="destructive"
                disabled={recordReversal.isPending || reversalReason.trim().length < 5}
              >
                {recordReversal.isPending ? "Recording…" : "Record status update"}
              </Button>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(receipt)} onOpenChange={(open) => !open && setReceipt(null)}>
        <DialogContent className="max-h-[95vh] overflow-y-auto bg-panel sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Verified digital receipt</DialogTitle>
            <DialogDescription>
              Persisted receipt associated with an approved payment.
            </DialogDescription>
          </DialogHeader>
          {receipt ? <PaymentReceipt receipt={receipt} /> : null}
        </DialogContent>
      </Dialog>
    </AppPage>
  );
}
