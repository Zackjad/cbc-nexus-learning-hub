import { format } from "date-fns";
import { Download, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { ManualPaymentReceipt } from "@/lib/manual-mpesa.functions";
import { formatKsh } from "@/lib/platform-queries";

function ReceiptBarcode({ value }: { value: string }) {
  const bars = Array.from({ length: 48 }, (_, index) => {
    const code = value.charCodeAt(index % value.length) || 65;
    return code % (index % 5 === 0 ? 3 : 5) === 0 ? 3 : 1;
  });

  let offset = 0;
  const parts = bars.map((width, index) => {
    const x = offset;
    offset += width + 1;
    return index % 2 === 0 ? (
      <rect key={index} x={x} y="0" width={width} height="44" fill="#19132d" />
    ) : null;
  });

  return (
    <svg viewBox={`0 0 ${offset} 44`} className="h-12 w-full" role="img" aria-label={`Barcode for ${value}`}>
      {parts}
    </svg>
  );
}

function ReceiptQr({ value }: { value: string }) {
  const cells = Array.from({ length: 7 * 7 }, (_, index) => {
    const row = Math.floor(index / 7);
    const column = index % 7;
    const finder =
      (row < 2 && column < 2) ||
      (row < 2 && column > 4) ||
      (row > 4 && column < 2);
    const hash = value.charCodeAt((row * 7 + column) % value.length) + row * 3 + column * 5;
    return finder || hash % 3 === 0;
  });

  return (
    <svg viewBox="0 0 70 70" className="size-16" role="img" aria-label={`Verification code ${value}`}>
      <rect width="70" height="70" rx="4" fill="#fff" />
      {cells.map((filled, index) =>
        filled ? (
          <rect
            key={index}
            x={(index % 7) * 10}
            y={Math.floor(index / 7) * 10}
            width="8"
            height="8"
            rx="1"
            fill="#19132d"
          />
        ) : null,
      )}
    </svg>
  );
}

function formatReceiptDate(value: Date, pattern: string): string {
  return Number.isNaN(value.getTime()) ? "Not available" : format(value, pattern);
}

export function PaymentReceipt({ receipt }: { receipt: ManualPaymentReceipt }) {
  const details = receipt.details;
  const paymentDate = new Date(details.payment_at);
  const approvalDate = new Date(details.approval_at);
  const receiptDate = Number.isNaN(approvalDate.getTime()) ? paymentDate : approvalDate;
  const isPaid = receipt.current_status === "PAID";
  const shareText = [
    `${details.platform_name} payment receipt`,
    `Receipt: ${details.receipt_number}`,
    `Student: ${details.student_name}${details.student_username ? ` (@${details.student_username})` : ""}`,
    `Amount: ${formatKsh(details.amount_ksh)}`,
    `Method: ${details.payment_method}`,
    `Recipient: ${details.recipient_phone}`,
    `M-Pesa transaction: ${details.transaction_code}`,
    `Subscription: ${details.plan_name}`,
    `Payment date: ${formatReceiptDate(paymentDate, "d MMM yyyy, HH:mm")}`,
    `Approval date: ${formatReceiptDate(approvalDate, "d MMM yyyy, HH:mm")}`,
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
          @page { size: A4 portrait; margin: 10mm; }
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
            background: #fff !important;
            color: #1d1740 !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          .receipt-no-print { display: none !important; }
        }
      `}</style>
      <article
        id="cbc-payment-receipt"
        className="mx-auto w-full max-w-3xl overflow-hidden rounded-lg border border-[#d6d0e1] bg-white text-[#201a3a] shadow-[0_16px_50px_-30px_rgba(36,23,69,0.45)]"
      >
        <header className="px-5 pt-5 sm:px-8 sm:pt-7">
          <div className="flex items-start gap-4">
            <img src="/favicon.svg" alt="CBC NEXUS logo" className="size-16 shrink-0 rounded-lg" />
            <h1 className="mt-2 font-display text-2xl font-black tracking-tight text-[#25204f] sm:text-4xl">
              {details.platform_name}
            </h1>
            <div className="ml-auto text-right">
              <div
                className={`inline-flex -rotate-3 items-center gap-2 rounded-md border-2 px-3 py-2 text-lg font-black tracking-[0.08em] ${
                  isPaid
                    ? "border-[#19a46f] bg-[#effaf5] text-[#0d7651]"
                    : "border-[#d05c56] bg-[#fff2f1] text-[#a33a35]"
                }`}
              >
                {isPaid ? "✓ PAID" : receipt.current_status}
              </div>
            </div>
          </div>

          <div className="mt-5 grid items-end gap-4 border-b-2 border-[#696276] pb-4 sm:grid-cols-2">
            <div>
              <p className="font-display text-base font-black uppercase text-[#2e2856] sm:text-lg">
                Official digital payment receipt
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#57516a]">
                {details.platform_name} Digital Educational Platform • Nairobi, Kenya
                <br />
                support@cbcnexus.com
              </p>
            </div>
            <dl className="text-right text-xs leading-5 text-[#302a50]">
              <div>
                <dt className="inline font-black uppercase">Receipt no: </dt>
                <dd className="inline break-all">{details.receipt_number}</dd>
              </div>
              <div>
                <dt className="inline font-black uppercase">Date issued: </dt>
                <dd className="inline">{formatReceiptDate(receiptDate, "d MMM yyyy, HH:mm")}</dd>
              </div>
              <div>
                <dt className="inline font-black uppercase">Payment status: </dt>
                <dd className="inline">{isPaid ? "VERIFIED & APPROVED" : receipt.current_status}</dd>
              </div>
            </dl>
          </div>
        </header>

        <div className="grid gap-5 px-5 py-5 sm:px-8">
          <div className="grid gap-5 border-b border-[#cfcad8] pb-5 sm:grid-cols-2">
            <section>
              <h2 className="mb-2 font-display text-sm font-black uppercase">Student information</h2>
              <dl className="space-y-1 text-sm">
                <ReceiptText label="Student name" value={details.student_name} />
                <ReceiptText
                  label="Username / account ID"
                  value={`${details.student_username ? `@${details.student_username}` : "Account"} · ${details.student_id}`}
                  mono
                />
              </dl>
            </section>
            <section>
              <h2 className="mb-2 font-display text-sm font-black uppercase">Transaction details</h2>
              <dl className="space-y-1 text-sm">
                <ReceiptText label="Payment method" value={details.payment_method} />
                <ReceiptText label="Transaction code" value={details.transaction_code} mono />
                <ReceiptText label="Recipient number" value={details.recipient_phone} />
              </dl>
            </section>
          </div>

          <section>
            <h2 className="mb-2 font-display text-sm font-black uppercase">Structured payment details</h2>
            <div className="overflow-hidden rounded-sm border border-[#d8d4df]">
              <table className="w-full border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-[#faf9fc] text-[#302a50]">
                    <th className="border-r border-[#d8d4df] p-2 text-left font-black">Item no.</th>
                    <th className="border-r border-[#d8d4df] p-2 text-left font-black">Description &amp; plan</th>
                    <th className="hidden border-r border-[#d8d4df] p-2 text-left font-black sm:table-cell">Billing period</th>
                    <th className="border-r border-[#d8d4df] p-2 text-center font-black">Qty</th>
                    <th className="border-r border-[#d8d4df] p-2 text-right font-black">Unit price</th>
                    <th className="p-2 text-right font-black">Total amount (KSh)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border-r border-t border-[#d8d4df] p-2">01</td>
                    <td className="border-r border-t border-[#d8d4df] p-2">
                      {details.platform_name} {details.plan_name} Subscription
                    </td>
                    <td className="hidden border-r border-t border-[#d8d4df] p-2 sm:table-cell">
                      Active from {formatReceiptDate(approvalDate, "d MMM yyyy")}
                    </td>
                    <td className="border-r border-t border-[#d8d4df] p-2 text-center">1</td>
                    <td className="border-r border-t border-[#d8d4df] p-2 text-right">{formatKsh(details.amount_ksh)}</td>
                    <td className="border-t border-[#d8d4df] p-2 text-right">{formatKsh(details.amount_ksh)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="ml-auto w-full border-t border-[#d8d4df] sm:w-[52%]">
                <ReceiptTotal label="Subtotal" value={formatKsh(details.amount_ksh)} />
                <ReceiptTotal label="Tax / VAT (0%)" value={formatKsh(0)} />
                <ReceiptTotal label="Total paid" value={formatKsh(details.amount_ksh)} bold />
              </div>
            </div>
          </section>

          <section className="rounded-md border border-[#cfc8da] bg-[#fbfafc] p-4">
            <h2 className="font-display text-sm font-black uppercase">Subscription timeline &amp; status</h2>
            <ul className="mt-2 space-y-1 text-xs text-[#302a50] sm:text-sm">
              <li>• Submitted for verification: {formatReceiptDate(paymentDate, "d MMM yyyy, HH:mm")} EAT</li>
              <li>• Verified &amp; approved: {formatReceiptDate(approvalDate, "d MMM yyyy, HH:mm")} EAT</li>
              <li>• Access: Active from {formatReceiptDate(approvalDate, "d MMM yyyy")}</li>
              <li>
                • Status: {isPaid ? "Manually Verified & Approved by System Administrator" : receipt.current_status}
              </li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-sm font-black uppercase">Authorized verification confirmed</h2>
            <div className="mt-2 grid items-center gap-3 sm:grid-cols-[1fr_80px]">
              <div>
                <ReceiptBarcode value={details.receipt_number} />
                <p className="mt-1 break-all text-[10px] uppercase text-[#57516a]">
                  Verified transaction ID: <span className="font-mono">{details.receipt_number}</span>
                </p>
              </div>
              <div className="hidden justify-self-end sm:block">
                <ReceiptQr value={`${details.receipt_number}:${details.transaction_code}`} />
              </div>
            </div>
          </section>

          {receipt.current_status !== "PAID" ? (
            <p className="rounded-md border border-[#e5aaa5] bg-[#fff5f4] p-3 text-center text-sm font-semibold text-[#9d3a35]">
              This payment was marked {receipt.current_status.toLowerCase()}. The original receipt details are retained for audit history.
            </p>
          ) : null}
          <footer className="border-t border-[#d9d5df] pt-3 text-center text-[10px] leading-relaxed text-[#686278]">
            Thank you for subscribing to CBC NEXUS. This receipt is automatically generated upon manual verification of payment via M-Pesa.
            <br />
            For support or inquiries, please contact billing@cbcnexus.com.
            <p className="mt-2">Page 1 of 1 • CBC NEXUS official document</p>
          </footer>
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

function ReceiptText({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex gap-2">
      <dt className="w-[145px] shrink-0 font-bold">{label}:</dt>
      <dd className={`min-w-0 break-words ${mono ? "font-mono text-xs" : ""}`}>{value}</dd>
    </div>
  );
}

function ReceiptTotal({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between border-b border-[#d8d4df] px-3 py-2 last:border-b-0 ${bold ? "font-black" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
