import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { money, dateUS, num } from "./format.js";
import { lineAmount, PAY_EN } from "./calc.js";

// Customer-facing documents are always in English.
const TITLE = { quote: "QUOTE", workorder: "WORK ORDER", invoice: "INVOICE" };
const M = 40; // page margin (pt)

function drawHeader(pdf, doc, company, title) {
  const W = pdf.internal.pageSize.getWidth();
  let y = M;
  let logoH = 0;
  if (company.logo && company.logoW && company.logoH) {
    const maxW = 170, maxH = 64;
    const k = Math.min(maxW / company.logoW, maxH / company.logoH);
    const w = company.logoW * k, h = company.logoH * k;
    try {
      pdf.addImage(company.logo, company.logo.indexOf("image/png") !== -1 ? "PNG" : "JPEG", M, y, w, h);
      logoH = h;
    } catch (e) { logoH = 0; }
  }
  if (!logoH) {
    // Fallback wordmark with a simple tire symbol
    pdf.setDrawColor(245, 158, 11); pdf.setLineWidth(5);
    pdf.circle(M + 22, y + 24, 17, "S");
    pdf.setLineWidth(1); pdf.setDrawColor(0); pdf.circle(M + 22, y + 24, 6, "S");
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(22); pdf.setTextColor(20);
    pdf.text((company.name || "FOX TIRES").toUpperCase(), M + 50, y + 32);
    logoH = 48;
  }
  // company details
  let cy = y + logoH + 14;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(80);
  const lines = [company.name && logoH && company.logo ? company.name : "", company.address,
    [company.city, [company.state, company.zip].filter(Boolean).join(" ")].filter(Boolean).join(", "),
    company.phone, company.email, company.showEin && company.ein ? "EIN: " + company.ein : ""].filter(Boolean);
  lines.forEach((t) => { pdf.text(String(t), M, cy); cy += 12; });

  // title block (right)
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(26); pdf.setTextColor(20);
  pdf.text(title, W - M, y + 24, { align: "right" });
  pdf.setFontSize(10); pdf.setFont("helvetica", "normal"); pdf.setTextColor(80);
  pdf.text("No. " + doc.number, W - M, y + 42, { align: "right" });
  pdf.text("Date: " + dateUS(doc.date), W - M, y + 55, { align: "right" });
  return Math.max(cy, y + 70) + 8;
}

export function makeDocPdf(doc, settings) {
  const company = settings.company;
  const pdf = new jsPDF({ unit: "pt", format: "letter" });
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();
  const isPaid = doc.type === "invoice" && doc.status === "paid";
  const title = doc.type === "invoice" && isPaid ? "RECEIPT" : TITLE[doc.type];

  let y = drawHeader(pdf, doc, company, title);
  pdf.setDrawColor(210); pdf.setLineWidth(0.7); pdf.line(M, y, W - M, y); y += 16;

  // Bill to / Vehicle
  const cs = doc.customerSnap || {}, vs = doc.vehicleSnap || {};
  const col2 = W / 2 + 10;
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(8); pdf.setTextColor(130);
  pdf.text("BILL TO", M, y); pdf.text("VEHICLE", col2, y);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10); pdf.setTextColor(20);
  let ly = y + 14, ry = y + 14;
  [cs.name, cs.address, cs.phone, cs.email].filter(Boolean).forEach((t) => { pdf.text(String(t), M, ly); ly += 13; });
  const vehLine = [vs.year, vs.make, vs.model].filter(Boolean).join(" ");
  [vehLine, vs.vin ? "VIN: " + vs.vin : "", vs.plate ? "Plate: " + vs.plate : "", doc.mileage ? "Mileage: " + doc.mileage : ""].filter(Boolean)
    .forEach((t) => { pdf.text(String(t), col2, ry); ry += 13; });
  y = Math.max(ly, ry) + 10;

  // Lines
  const body = (doc.lines || []).map((l) => [l.desc || "", String(num(l.qty)), money(l.unitPrice), money(lineAmount(l))]);
  autoTable(pdf, {
    startY: y,
    head: [["Description", "Qty", "Unit Price", "Amount"]],
    body: body.length ? body : [["", "", "", ""]],
    theme: "striped",
    margin: { left: M, right: M },
    styles: { font: "helvetica", fontSize: 9.5, cellPadding: 6, textColor: 30 },
    headStyles: { fillColor: [30, 30, 30], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [247, 247, 247] },
    columnStyles: { 0: { cellWidth: "auto" }, 1: { halign: "right", cellWidth: 40 }, 2: { halign: "right", cellWidth: 80 }, 3: { halign: "right", cellWidth: 80 } },
  });
  y = pdf.lastAutoTable.finalY + 14;

  // Totals — every fee on its own line
  const t = doc.totals || {};
  const rows = [["Subtotal", money(t.subtotal)]];
  if (num(t.salesTax) > 0) rows.push(["Sales Tax", money(t.salesTax)]);
  if (num(t.tireFee) > 0) rows.push(["California Tire Fee (" + t.tireFeeCount + " x " + money(t.tireFeeRate) + ")", money(t.tireFee)]);
  if (num(t.disposalFee) > 0) rows.push(["Tire Disposal Fee (" + t.disposalCount + " x " + money(t.disposalFeeRate) + ")", money(t.disposalFee)]);
  if (num(t.tpmsFee) > 0) rows.push(["TPMS Sensor Recycling Fee", money(t.tpmsFee)]);

  if (y + rows.length * 16 + 120 > H - 70) { pdf.addPage(); y = M; }
  const labelX = W - M - 230, valX = W - M;
  pdf.setFontSize(10);
  rows.forEach(([a, b]) => {
    pdf.setFont("helvetica", "normal"); pdf.setTextColor(70);
    pdf.text(a, labelX, y); pdf.text(b, valX, y, { align: "right" }); y += 16;
  });
  pdf.setDrawColor(30); pdf.setLineWidth(1); pdf.line(labelX, y - 6, valX, y - 6);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(13); pdf.setTextColor(20);
  pdf.text(doc.type === "quote" ? "ESTIMATED TOTAL" : "TOTAL", labelX, y + 8);
  pdf.text(money(t.total), valX, y + 8, { align: "right" });
  y += 30;

  // Payment / notes (left side, under the table)
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(9.5); pdf.setTextColor(70);
  if (doc.type === "invoice") {
    if (isPaid) {
      pdf.setTextColor(22, 128, 61); pdf.setFont("helvetica", "bold"); pdf.setFontSize(20);
      pdf.text("PAID", M, y, { angle: 0 });
      pdf.setFont("helvetica", "normal"); pdf.setFontSize(9.5); pdf.setTextColor(70);
      pdf.text("Paid by " + (PAY_EN[doc.paymentMethod] || "-") + " on " + dateUS(doc.paidDate || doc.date), M, y + 16);
    } else {
      pdf.text("Payment due upon receipt.", M, y);
      if (doc.payment && doc.payment.url) {
        pdf.setTextColor(30, 64, 175);
        pdf.textWithLink("Pay online by card: " + doc.payment.url, M, y + 14, { url: doc.payment.url });
        pdf.setTextColor(70);
      }
    }
  }
  if (doc.type === "quote") pdf.text("This quote is an estimate and is valid for 30 days from the date above.", M, y);
  if (doc.notes) {
    const wrapped = pdf.splitTextToSize("Notes: " + doc.notes, W - 2 * M);
    pdf.text(wrapped, M, y + (doc.type === "invoice" && isPaid ? 36 : 18));
  }
  if (doc.type === "workorder") {
    const sy = H - 120;
    pdf.setDrawColor(120); pdf.setLineWidth(0.6);
    pdf.line(M, sy, M + 220, sy); pdf.line(W - M - 120, sy, W - M, sy);
    pdf.setFontSize(8); pdf.setTextColor(120);
    pdf.text("Customer authorization signature", M, sy + 11); pdf.text("Date", W - M - 120, sy + 11);
  }

  // footer on every page
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9); pdf.setTextColor(120);
    pdf.text(company.footer || "Thank you for your business!", W / 2, H - 40, { align: "center" });
    pdf.text("Page " + i + " of " + pages, W - M, H - 24, { align: "right" });
  }
  return pdf;
}

export function downloadDocPdf(doc, settings) {
  const pdf = makeDocPdf(doc, settings);
  const kind = doc.type === "invoice" && doc.status === "paid" ? "Receipt" : { quote: "Quote", workorder: "WorkOrder", invoice: "Invoice" }[doc.type];
  pdf.save("FoxTires-" + kind + "-" + doc.number + ".pdf");
}
