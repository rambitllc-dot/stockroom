import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { money, dateBR, num } from "./format.js";
import { PAY_PT } from "./calc.js";

const periodLabel = (r) => (r.from ? dateBR(r.from) : "início") + " a " + (r.to ? dateBR(r.to) : "hoje");

function summaryRows(r) {
  return [
    ["Vendas (subtotal sem impostos)", r.subtotal],
    ["(-) Custo dos produtos vendidos", -r.cost],
    ["(+) Taxa de descarte cobrada", r.disposalFee],
    ["(+) Taxa de reciclagem TPMS cobrada", r.tpmsFee],
    ["(+) 1,5% retido da Tire Fee", r.tireFeeRetained],
    ["(-) Taxas Venmo / cartão", -r.payFees],
    ["LUCRO BRUTO", r.grossProfit],
    ["(-) Despesas", -r.expensesTotal],
    ["LUCRO LÍQUIDO", r.netProfit],
  ];
}
const feeRows = (r) => [
  ["Pneus novos vendidos (com taxa)", r.tireFeeCount],
  ["California Tire Fee cobrada", r.tireFee],
  ["1,5% retido pela loja", r.tireFeeRetained],
  ["A pagar ao estado", r.tireFeeOwed],
];

export function exportReportXlsx(r) {
  const wb = XLSX.utils.book_new();
  const add = (name, aoa, widths) => {
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    if (widths) ws["!cols"] = widths.map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add("Resumo", [
    ["Fox Tires — Relatório"], ["Período: " + periodLabel(r)], [],
    ["Faturamento total recebido (com impostos e taxas)", r.total],
    ["Sales Tax cobrado (a repassar)", r.salesTax], [],
    ...summaryRows(r), [],
    ["California Tire Fee"], ...feeRows(r), [],
    ["Faturas em aberto (a receber)", r.openTotal],
  ], [52, 18]);

  add("Vendas", [
    ["Data", "Fatura", "Cliente", "Pagamento", "Subtotal", "Sales Tax", "Tire Fee", "Descarte", "TPMS", "Total", "Custo", "Taxa pgto", "Lucro bruto"],
    ...r.invoices.map((d) => {
      const t = d.totals || {};
      const profit = num(t.subtotal) - num(t.cost) + num(t.disposalFee) + num(t.tpmsFee) + num(t.tireFeeRetained) - num(d.payFee);
      return [dateBR(d.date), d.number, (d.customerSnap && d.customerSnap.name) || "", PAY_PT[d.paymentMethod] || "", num(t.subtotal), num(t.salesTax), num(t.tireFee), num(t.disposalFee), num(t.tpmsFee), num(d.total), num(t.cost), num(d.payFee), Math.round(profit * 100) / 100];
    }),
  ], [12, 12, 26, 12, 11, 11, 10, 10, 9, 11, 10, 10, 12]);

  add("Despesas", [["Data", "Categoria", "Descrição", "Pagamento", "Valor"],
    ...r.expenses.map((e) => [dateBR(e.date), e.category, e.description, PAY_PT[e.paymentMethod] || "", num(e.amount)])], [12, 22, 40, 12, 12]);

  add("Por forma de pagamento", [["Forma", "Faturas", "Total", "Taxas"],
    ...Object.keys(r.byMethod).map((m) => [PAY_PT[m] || m, r.byMethod[m].count, r.byMethod[m].total, r.byMethod[m].fee])], [18, 10, 14, 12]);

  XLSX.writeFile(wb, "FoxTires-Relatorio-" + (r.from || "inicio") + "_" + (r.to || "hoje") + ".xlsx");
}

export function exportReportPdf(r, companyName) {
  const pdf = new jsPDF({ unit: "pt", format: "letter" });
  const W = pdf.internal.pageSize.getWidth();
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(18);
  pdf.text((companyName || "Fox Tires") + " - Relatorio", 40, 50);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(10); pdf.setTextColor(90);
  pdf.text("Periodo: " + periodLabel(r), 40, 66);
  const fmt = (n) => (typeof n === "number" ? money(n) : String(n));
  const strip = (s) => s.replace(/[áàâã]/g, "a").replace(/é/g, "e").replace(/í/g, "i").replace(/[óô]/g, "o").replace(/ú/g, "u").replace(/ç/g, "c").replace(/[ÁÂ]/g, "A").replace(/É/g, "E").replace(/Ó/g, "O").replace(/Ç/g, "C").replace(/—/g, "-");
  const tbl = (head, body, y) => autoTable(pdf, {
    startY: y, head: [head], body, theme: "grid", margin: { left: 40, right: 40 },
    styles: { fontSize: 9, cellPadding: 4 }, headStyles: { fillColor: [30, 30, 30], textColor: 255 },
    columnStyles: { [head.length - 1]: { halign: "right" } },
  });

  tbl(["Resumo", "Valor"], summaryRows(r).map(([a, b]) => [strip(a), fmt(b)]), 82);
  tbl(["California Tire Fee", "Valor"], feeRows(r).map(([a, b], i) => [strip(a), i === 0 ? String(b) : fmt(b)]), pdf.lastAutoTable.finalY + 14);
  tbl(["Outros valores", "Valor"], [["Sales Tax cobrado (a repassar)", fmt(r.salesTax)], ["Total recebido (com impostos e taxas)", fmt(r.total)], ["Faturas em aberto (a receber)", fmt(r.openTotal)]], pdf.lastAutoTable.finalY + 14);
  tbl(["Forma de pagamento", "Faturas", "Total", "Taxas"], Object.keys(r.byMethod).filter((m) => r.byMethod[m].count).map((m) => [strip(PAY_PT[m] || m), r.byMethod[m].count, fmt(r.byMethod[m].total), fmt(r.byMethod[m].fee)]), pdf.lastAutoTable.finalY + 14);

  pdf.addPage();
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(13); pdf.setTextColor(20); pdf.text("Vendas (faturas pagas)", 40, 50);
  tbl(["Data", "Fatura", "Cliente", "Pgto", "Subtotal", "Tax", "Tire Fee", "Total"],
    r.invoices.map((d) => { const t = d.totals || {}; return [dateBR(d.date), d.number, strip((d.customerSnap && d.customerSnap.name) || ""), strip(PAY_PT[d.paymentMethod] || ""), fmt(num(t.subtotal)), fmt(num(t.salesTax)), fmt(num(t.tireFee)), fmt(num(d.total))]; }), 60);

  if (r.expenses.length) {
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(13); pdf.text("Despesas", 40, pdf.lastAutoTable.finalY + 30);
    tbl(["Data", "Categoria", "Descricao", "Valor"], r.expenses.map((e) => [dateBR(e.date), strip(e.category), strip(e.description || ""), fmt(num(e.amount))]), pdf.lastAutoTable.finalY + 38);
  }
  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { pdf.setPage(i); pdf.setFontSize(8); pdf.setTextColor(130); pdf.text("Pagina " + i + " de " + pages, W - 40, pdf.internal.pageSize.getHeight() - 24, { align: "right" }); }
  pdf.save("FoxTires-Relatorio-" + (r.from || "inicio") + "_" + (r.to || "hoje") + ".pdf");
}
