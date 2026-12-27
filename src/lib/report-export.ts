/** Safe CSV export (prevents spreadsheet formula injection) and printable PDF report helper. */

function sanitizeCsvCell(value: unknown): string {
  const raw = value == null ? "" : String(value);
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(raw);
  const safe = needsFormulaGuard ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates a clean, printable academic report in a hidden iframe and triggers browser Print / Save as PDF.
 * Avoids window.open (works cleanly inside embedded iframes) and escapes every dynamic value against XSS.
 */
export function printReportPdf(options: {
  title: string;
  subtitle?: string;
  summary?: { label: string; value: string }[];
  headers: string[];
  rows: (string | number | null | undefined)[][];
  footerNote?: string;
}): void {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const summaryHtml =
    options.summary && options.summary.length > 0
      ? `<div class="summary">${options.summary
          .map(
            (s) =>
              `<div class="stat"><div class="stat-label">${escapeHtml(s.label)}</div><div class="stat-val">${escapeHtml(s.value)}</div></div>`,
          )
          .join("")}</div>`
      : "";

  const headHtml = options.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
  const bodyHtml =
    options.rows.length > 0
      ? options.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${escapeHtml(cell == null ? "—" : String(cell))}</td>`).join("")}</tr>`,
          )
          .join("")
      : `<tr><td colspan="${options.headers.length}" style="text-align:center;color:#64748b;padding:20px;">No records available.</td></tr>`;

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(options.title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 28px; }
    .brand { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #7c3aed; padding-bottom: 12px; margin-bottom: 18px; }
    .brand h1 { font-size: 20px; margin: 0; color: #1e1b4b; }
    .brand span { font-size: 11px; color: #6d28d9; font-weight: 700; letter-spacing: 0.08em; }
    .sub { color: #475569; font-size: 13px; margin: 0 0 18px; }
    .summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin-bottom: 18px; }
    .stat { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
    .stat-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
    .stat-val { font-size: 18px; font-weight: 700; margin-top: 2px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; }
    th { background: #ede9fe; color: #3b0764; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
    .footer { margin-top: 20px; font-size: 11px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { margin: 14mm; } }
  </style>
</head>
<body>
  <div class="brand">
    <h1>${escapeHtml(options.title)}</h1>
    <span>CBC NEXUS · LEARN. CONNECT. DISCOVER.</span>
  </div>
  ${options.subtitle ? `<p class="sub">${escapeHtml(options.subtitle)}</p>` : ""}
  ${summaryHtml}
  <table>
    <thead><tr>${headHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  <div class="footer">
    <span>${escapeHtml(options.footerNote ?? "Generated from live CBC NEXUS database records.")}</span>
    <span>Printed ${escapeHtml(new Date().toLocaleString())}</span>
  </div>
</body>
</html>`;

  const doc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 1000);
  }, 200);
}
