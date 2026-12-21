import { advice, axes, type Stats } from "./trends.ts";
// The report uses only generated ASCII labels and numeric totals.
export function reportPDF(
  from: string,
  to: string,
  s: Stats,
  b: Stats,
  currency: string,
) {
  let stream = "";
  const text = (x: number, y: number, n: number, line: string) => {
    const safe = line.replace(/[^ -~]/g, " ").replace(/[()\\]/g, "\\$&");
    stream +=
      "BT /F1 " + n + " Tf " + x + " " + y + " Td (" + safe + ") Tj ET\n";
  };
  stream += "0.32 0.24 0.62 rg 0 699 595 143 re f 1 1 1 rg\n";
  text(42, 791, 26, "Life OS    /    Life analytics");
  text(42, 755, 14, from + "   to   " + to);
  text(
    42,
    728,
    12,
    "Balance coverage   " +
      s.balance +
      "%    |    " +
      s.active +
      " active days",
  );
  stream += "0.15 0.14 0.25 rg\n";
  text(42, 663, 14, "Activity");
  text(295, 663, 12, "Current");
  text(431, 663, 12, "Previous");
  const rows = [
    ["Days", s.days, b.days],
    ["Tasks completed", s.done, b.done],
    ["Focus minutes", s.focus, b.focus],
    ["Habit targets reached", s.hits, b.hits],
    ["Flashcard reviews", s.reviews, b.reviews],
    ["Milestones", s.milestones, b.milestones],
    ["Average sleep (min)", s.sleep, b.sleep],
  ];
  if (currency)
    rows.push([
      "Expenses (" + currency + ")",
      (s.spent / 100).toFixed(2),
      (b.spent / 100).toFixed(2),
    ]);
  rows.forEach((row, i) =>
    row.forEach((v, j) =>
      text([42, 295, 431][j], 636 - i * 23, 11, String(v ?? "-")),
    ),
  );
  text(42, 430, 15, "Balance   /   share of days with activity");
  axes.forEach((name, i) => {
    const y = 399 - 24 * i;
    text(42, y, 11, name);
    text(493, y, 11, s.spread[i] + "%");
    stream +=
      "0.91 0.89 0.98 rg 138 " +
      y +
      " 332 9 re f 0.42 0.32 0.73 rg 138 " +
      y +
      " " +
      s.spread[i] * 3.32 +
      " 9 re f 0.15 0.14 0.25 rg\n";
  });
  text(42, 232, 15, "Patterns and next steps");
  let y = 204;
  for (const line of advice(s, b))
    for (const part of line.match(/.{1,88}(?:\s|$)/g) ?? []) {
      text(42, y, 11, part);
      y -= 18;
    }
  text(
    42,
    47,
    10,
    "Based on saved entries. Missing days lower coverage. Workload reminders are descriptive only.",
  );
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
  ];
  let pdf = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + obj + "\nendobj\n";
  });
  return (
    pdf +
    xref +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    pdf.length +
    "\n%%EOF\n"
  );
}
export function downloadReport(...args: Parameters<typeof reportPDF>) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([reportPDF(...args)], { type: "application/pdf" }),
  );
  link.download = "LifeOS-" + args[0] + "-" + args[1] + ".pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
