import { round2, num } from "./format.js";

// ── Default settings (all editable in the Configurações screen) ─────────────
export const DEFAULT_SETTINGS = {
  company: {
    name: "Fox Tires",
    address: "",
    city: "",
    state: "CA",
    zip: "",
    phone: "",
    email: "",
    ein: "",
    showEin: false,
    logo: "",
    logoW: 0,
    logoH: 0,
    footer: "Thank you for your business!",
  },
  fees: {
    tireFee: 1.75, // California Tire Fee, per new tire
    tireFeeRetainPct: 1.5, // % of the fee the shop keeps
    tireFeeConditions: ["New"], // conditions that pay the fee
    disposalFee: 3, // per old tire left with the shop
    tpmsPct: 1.5, // TPMS sensor recycling fee, % of sensor price
    tpmsCap: 15, // max per sensor
    defaultTaxRate: 0, // default sales tax % for new items
  },
  payments: {
    venmoPct: 1.9,
    venmoFixed: 0.1,
    cardPct: 2.9,
    cardFixed: 0.3,
  },
};

export function mergeSettings(saved) {
  const s = saved || {};
  return {
    company: { ...DEFAULT_SETTINGS.company, ...(s.company || {}) },
    fees: { ...DEFAULT_SETTINGS.fees, ...(s.fees || {}) },
    payments: { ...DEFAULT_SETTINGS.payments, ...(s.payments || {}) },
  };
}

export const CONDITIONS = ["New", "Used", "Half-life", "Remold"];
export const CONDITION_PT = { New: "Novo", Used: "Usado", "Half-life": "Meia-vida", Remold: "Remold" };
export const CONDITION_EN = { New: "New", Used: "Used", "Half-life": "Half-life", Remold: "Remold" };
export const CATEGORY_PT = { Tires: "Pneus", TPMS: "Sensor TPMS", Other: "Outros" };
export const PAY_METHODS = ["cash", "card", "zelle", "venmo"];
export const PAY_PT = { cash: "Dinheiro", card: "Cartão", zelle: "Zelle", venmo: "Venmo" };
export const PAY_EN = { cash: "Cash", card: "Card", zelle: "Zelle", venmo: "Venmo" };

export const lineAmount = (l) => round2(num(l.qty) * num(l.unitPrice));

// ── Totals for one quote / work order / invoice ─────────────────────────────
// Sales tax is per line. All fees are separate lines and are NOT taxed.
export function computeTotals(lines, opts, settings) {
  const f = settings.fees;
  let subtotal = 0,
    salesTax = 0,
    cost = 0,
    tireCount = 0,
    feeTires = 0,
    tpmsFee = 0,
    tpmsCount = 0;

  (lines || []).forEach((l) => {
    const qty = num(l.qty);
    const amt = lineAmount(l);
    subtotal += amt;
    salesTax += round2((amt * num(l.taxRate)) / 100);
    if (l.kind === "item") {
      cost += qty * num(l.unitCost);
      if (l.category === "Tires") {
        tireCount += qty;
        if ((f.tireFeeConditions || []).indexOf(l.condition || "New") !== -1) feeTires += qty;
      }
      if (l.category === "TPMS") {
        const perSensor = round2(Math.min(num(f.tpmsCap), (num(l.unitPrice) * num(f.tpmsPct)) / 100));
        tpmsFee += perSensor * qty;
        tpmsCount += qty;
      }
    }
  });

  const tireFee = round2(feeTires * num(f.tireFee));
  const tireFeeRetained = Math.round(((tireFee * num(f.tireFeeRetainPct)) / 100) * 10000) / 10000;
  const tireFeeOwed = Math.round((tireFee - tireFeeRetained) * 10000) / 10000;

  const oldTires = opts && opts.leftOldTires ? (opts.oldTireCount === "" || opts.oldTireCount == null ? tireCount : num(opts.oldTireCount)) : 0;
  const disposalFee = round2(oldTires * num(f.disposalFee));

  subtotal = round2(subtotal);
  salesTax = round2(salesTax);
  tpmsFee = round2(tpmsFee);
  const total = round2(subtotal + salesTax + tireFee + disposalFee + tpmsFee);

  return {
    subtotal,
    salesTax,
    tireFee,
    tireFeeCount: feeTires,
    tireFeeRetained,
    tireFeeOwed,
    disposalFee,
    disposalCount: oldTires,
    tpmsFee,
    tpmsCount,
    total,
    cost: round2(cost),
    // rates used, so old documents keep printing the amounts they were issued with
    tireFeeRate: num(f.tireFee),
    disposalFeeRate: num(f.disposalFee),
  };
}

// Processing fee the shop pays when the customer pays with Venmo / card
export function paymentFee(total, method, settings) {
  const p = settings.payments;
  if (method === "venmo") return round2((total * num(p.venmoPct)) / 100 + num(p.venmoFixed));
  if (method === "card") return round2((total * num(p.cardPct)) / 100 + num(p.cardFixed));
  return 0;
}

// Gross profit of one invoice. Sales tax and the part of the tire fee owed to
// the state are pass-through money, so they are NOT profit.
export function invoiceProfit(t, payFee) {
  return round2(t.subtotal - t.cost + t.disposalFee + t.tpmsFee + t.tireFeeRetained - (payFee || 0));
}

// ── Report for a date range ─────────────────────────────────────────────────
export function buildReport(docs, expenses, from, to, settings) {
  const inRange = (d) => (!from || d >= from) && (!to || d <= to);
  const invoices = docs
    .filter((d) => d.type === "invoice" && d.status === "paid" && inRange(d.date))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const openInvoices = docs.filter((d) => d.type === "invoice" && d.status === "open" && inRange(d.date));
  const exp = (expenses || []).filter((e) => inRange(e.date)).sort((a, b) => (a.date < b.date ? -1 : 1));

  const sum = (k) => invoices.reduce((s, d) => s + num(d.totals && d.totals[k]), 0);
  const subtotal = round2(sum("subtotal"));
  const salesTax = round2(sum("salesTax"));
  const tireFee = round2(sum("tireFee"));
  const tireFeeCount = sum("tireFeeCount");
  const tireFeeRetained = round2(sum("tireFeeRetained"));
  const tireFeeOwed = round2(tireFee - tireFeeRetained);
  const disposalFee = round2(sum("disposalFee"));
  const tpmsFee = round2(sum("tpmsFee"));
  const total = round2(sum("total"));
  const cost = round2(sum("cost"));
  const payFees = round2(invoices.reduce((s, d) => s + num(d.payFee), 0));
  const grossProfit = round2(subtotal - cost + disposalFee + tpmsFee + tireFeeRetained - payFees);
  const expensesTotal = round2(exp.reduce((s, e) => s + num(e.amount), 0));
  const netProfit = round2(grossProfit - expensesTotal);

  const byMethod = {};
  PAY_METHODS.forEach((m) => (byMethod[m] = { count: 0, total: 0, fee: 0 }));
  invoices.forEach((d) => {
    const m = byMethod[d.paymentMethod] || (byMethod[d.paymentMethod] = { count: 0, total: 0, fee: 0 });
    m.count += 1;
    m.total = round2(m.total + num(d.total));
    m.fee = round2(m.fee + num(d.payFee));
  });

  const byCategory = {};
  exp.forEach((e) => (byCategory[e.category] = round2((byCategory[e.category] || 0) + num(e.amount))));

  return {
    from,
    to,
    invoices,
    openInvoices,
    openTotal: round2(openInvoices.reduce((s, d) => s + num(d.total), 0)),
    expenses: exp,
    subtotal,
    salesTax,
    tireFee,
    tireFeeCount,
    tireFeeRetained,
    tireFeeOwed,
    disposalFee,
    tpmsFee,
    total,
    cost,
    payFees,
    grossProfit,
    expensesTotal,
    netProfit,
    byMethod,
    byCategory,
  };
}

// ── Document numbering: INV-0001, QT-0001, WO-0001 ──────────────────────────
const PREFIX = { quote: "QT", workorder: "WO", invoice: "INV" };
export function nextNumber(docs, type) {
  let max = 0;
  docs.forEach((d) => {
    if (d.type !== type) return;
    const n = parseInt(String(d.number || "").replace(/\D/g, ""), 10);
    if (!isNaN(n) && n > max) max = n;
  });
  const s = String(max + 1);
  return PREFIX[type] + "-" + (s.length < 4 ? ("0000" + s).slice(-4) : s);
}

// Stock effect of a document: only issued (non-void) invoices take stock out
export function stockUsage(doc) {
  const out = {};
  if (!doc || doc.type !== "invoice" || doc.status === "void") return out;
  (doc.lines || []).forEach((l) => {
    if (l.kind === "item" && l.itemId) out[l.itemId] = (out[l.itemId] || 0) + num(l.qty);
  });
  return out;
}
