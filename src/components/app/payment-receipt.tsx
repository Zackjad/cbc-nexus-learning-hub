import { format } from "date-fns";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { ManualPaymentReceipt } from "@/lib/manual-mpesa.functions";
import { formatKsh } from "@/lib/platform-queries";

export function PaymentReceipt({ receipt }: { receipt: ManualPaymentReceipt }) {
  const details = receipt.details;
  const shareText = [
    `${details.platform_name} payment receipt`,
    `Receipt: ${details.receipt_number}`,
    `Student: ${details.student_name}${details.student_username ? ` (@${details.student_username})` : ""}`,
    `Amount: ${formatKsh(details.amount_ksh)}`,
    `Method: ${details.payment_method}`,
    `Recipient: ${details.recipient_phone}`,
    `M-Pesa transaction: ${details.transaction_code}`,
    `Subscription: ${details.plan_name}`,
    `Payment date: ${format(new Date(details.payment_at), "d MMM yyyy, HH:mm")}`,
    `Approval date: ${format(new Date(details.approval_at), "d MMM yyyy, HH:mm")}`,
    `Status: ${details.status}`,
  ].join("\n");

  async function shareReceipt() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${details.platform_name} receipt ${details.receipt_number}`, text: shareText });
      } else {
        await navigator.clipboard.writeText(shareText);
        toast.success("Receipt details copied. You can paste them into a message.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Could not share the receipt from this browser.");
    }
  }

  return (
    <div className="grid gap-4">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #cbc-payment-receipt, #cbc-payment-receipt * { visibility: visible !important; }
          #cbc-payment-receipt {
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          .receipt-no-print { display: none !important; }
        }
      `}</style>
      <article
        id="cbc-payment-receipt"
        className="mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-lilac/35 bg-[#100c20] text-foreground shadow-glow"
      >
        <header className="flex items-center gap-4 border-b border-lilac/20 bg-gradient-to-r from-[#21123b] to-[#120f22] p-5 sm:p-7">
          <img src="/favicon.svg" alt="CBC NEXUS logo" className="size-14 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lilac">Official payment receipt</p>
            <h2 className="mt-1 font-display text-xl font-bold sm:text-2xl">{details.platform_name}</h2>
            <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
              Receipt {details.receipt_number}
            </p>
          </div>
          <span
            className={`ml-auto rounded-full border px-3 py-1 text-xs font-bold tracking-wider ${
              receipt.current_status === "PAID"
                ? "border-emerald-accent/40 bg-emerald-accent/10 text-emerald-accent"
                : "border-destructive/40 bg-destructive/10 text-destructive"
            }`}
          >
            {receipt.current_status}
          </span>
        </header>

        <div className="grid gap-5 p-5 sm:p-7">
          <div className="grid gap-3 sm:grid-cols-2">
            <ReceiptField label="Student" value={details.student_name} />
            <ReceiptField
              label="Username / account ID"
              value={`${details.student_username ? `@${details.student_username} · ` : ""}${details.student_id}`}
            />
            <ReceiptField label="M-Pesa transaction code" value={details.transaction_code} mono />
            <ReceiptField label="Amount paid" value={formatKsh(details.amount_ksh)} prominent />
            <ReceiptField label="Payment method" value={details.payment_method} />
            <ReceiptField label="Recipient number" value={details.recipient_phone} mono />
            <ReceiptField label="Subscription purchased" value={details.plan_name} />
            <ReceiptField label="Payment date" value={format(new Date(details.payment_at), "d MMM yyyy, HH:mm")} />
            <ReceiptField label="Approval date" value={format(new Date(details.approval_at), "d MMM yyyy, HH:mm")} />
          </div>

          <div className="rounded-xl border border-emerald-accent/25 bg-emerald-accent/5 p-4">
            <p className="text-sm font-semibold text-emerald-accent">Authorized verification confirmed</p>
            <p className="mt-1 text-xs leading-relaxed text-foreground/75">
              {details.verification_confirmation}
            </p>
          </div>
          {receipt.current_status !== "PAID" ? (
            <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-center text-sm font-semibold text-destructive">
              This payment was marked {receipt.current_status.toLowerCase()}. The original receipt details are retained for audit history.
            </p>
          ) : null}
          <p className="text-center text-[11px] text-muted-foreground">
            This receipt is linked to a manually verified CBC NEXUS payment record.
          </p>
        </div>
      </article>

      <div className="receipt-no-print flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => window.print()}>
          <Download className="mr-1.5 size-4" /> Print / save as PDF
        </Button>
        <Button type="button" variant="hero" onClick={() => void shareReceipt()}>
          <Share2 className="mr-1.5 size-4" /> Share receipt
        </Button>
      </div>
    </div>
  );
}

function ReceiptField({
  label,
  value,
  mono = false,
  prominent = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  prominent?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 break-words ${prominent ? "font-display text-xl font-bold text-lilac" : "text-sm"} ${mono ? "font-mono" : ""}`}>
        {value}
      </p>
    </div>
  );
}
