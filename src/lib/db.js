import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { num } from "./format.js";

const BASE = SUPABASE_URL + "/rest/v1";
const HEAD = { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY };

async function req(path, { method = "GET", body, prefer } = {}) {
  const r = await fetch(BASE + path, {
    method,
    headers: prefer ? { ...HEAD, Prefer: prefer } : HEAD,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) {
    let msg = text;
    try { msg = JSON.parse(text).message || text; } catch (e) { /* keep raw text */ }
    const err = new Error(msg);
    err.status = r.status;
    err.raw = text;
    throw err;
  }
  return text ? JSON.parse(text) : null;
}

const upsert = (table, row) =>
  req("/" + table, { method: "POST", body: row, prefer: "resolution=merge-duplicates,return=representation" }).then((r) => r[0]);
const remove = (table, id) => req("/" + table + "?id=eq." + encodeURIComponent(id), { method: "DELETE" });

// ── Items (tires, sensors, other) ───────────────────────────────────────────
const CORE = ["id", "name", "description", "sku", "price", "cost", "quantity", "lowStockThreshold", "category", "aisle", "supplier", "expiry", "notes", "createdAt"];

export function itemToDb(item) {
  const custom = {};
  Object.keys(item).forEach((k) => {
    if (CORE.indexOf(k) === -1 && k !== "_t") custom[k] = item[k];
  });
  return {
    id: item.id,
    name: item.name,
    description: item.description || "",
    sku: item.sku || "",
    price: num(item.price),
    cost: num(item.cost),
    quantity: Math.round(num(item.quantity)),
    low_stock_threshold: Math.round(num(item.lowStockThreshold)),
    category: item.category || "Tires",
    aisle: item.aisle || "",
    supplier: item.supplier || "",
    expiry: item.expiry || "",
    notes: item.notes || "",
    custom_data: custom,
    created_at: item.createdAt,
  };
}
export function dbToItem(r) {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    sku: r.sku,
    price: num(r.price),
    cost: num(r.cost),
    quantity: num(r.quantity),
    lowStockThreshold: num(r.low_stock_threshold),
    category: r.category || "Tires",
    aisle: r.aisle,
    supplier: r.supplier,
    expiry: r.expiry,
    notes: r.notes,
    createdAt: r.created_at,
    ...(r.custom_data || {}),
  };
}

// ── Custom fields ───────────────────────────────────────────────────────────
const fieldToDb = (f, i) => ({ id: f.id, key: f.key, label: f.label, type: f.type, required: !!f.required, sort_order: i });
const dbToField = (r) => ({ id: r.id, key: r.key, label: r.label, type: r.type, required: r.required, core: false, sort_order: r.sort_order });

// ── Documents ───────────────────────────────────────────────────────────────
function docToDb(d) {
  const { id, type, number, status, customerId, vehicleId, date, total, paymentMethod, ...rest } = d;
  return {
    id, type, number, status,
    customer_id: customerId || null,
    vehicle_id: vehicleId || null,
    doc_date: date,
    total: num(total),
    payment_method: paymentMethod || null,
    data: rest,
  };
}
const dbToDoc = (r) => ({
  ...(r.data || {}),
  id: r.id,
  type: r.type,
  number: r.number,
  status: r.status,
  customerId: r.customer_id,
  vehicleId: r.vehicle_id,
  date: r.doc_date,
  total: num(r.total),
  paymentMethod: r.payment_method,
});

const dbToExpense = (r) => ({ id: r.id, date: r.exp_date, category: r.category, description: r.description || "", amount: num(r.amount), paymentMethod: r.payment_method || "" });
const expenseToDb = (e) => ({ id: e.id, exp_date: e.date, category: e.category, description: e.description || "", amount: num(e.amount), payment_method: e.paymentMethod || null });

export const db = {
  async loadAll() {
    const [items, fields, customers, vehicles, docs, expenses, settings] = await Promise.all([
      req("/items?order=created_at.desc"),
      req("/custom_fields?order=sort_order.asc"),
      req("/customers?order=name.asc"),
      req("/vehicles?order=created_at.asc"),
      req("/documents?order=doc_date.desc,created_at.desc"),
      req("/expenses?order=exp_date.desc,created_at.desc"),
      req("/settings?id=eq.main"),
    ]);
    return {
      items: items.map(dbToItem),
      fields: fields.map(dbToField),
      customers,
      vehicles,
      docs: docs.map(dbToDoc),
      expenses: expenses.map(dbToExpense),
      settings: settings[0] ? settings[0].data : null,
    };
  },

  saveItem: (item) => upsert("items", itemToDb(item)).then(dbToItem),
  deleteItem: (id) => remove("items", id),
  adjustStock: (id, delta) => req("/rpc/adjust_stock", { method: "POST", body: { p_id: id, p_delta: delta } }),

  async replaceFields(fields) {
    await req("/custom_fields?id=not.is.null", { method: "DELETE" });
    if (!fields.length) return [];
    const rows = await req("/custom_fields", { method: "POST", body: fields.map(fieldToDb), prefer: "return=representation" });
    return rows.map(dbToField);
  },

  saveCustomer: (c) => upsert("customers", { id: c.id, name: c.name, phone: c.phone || "", email: c.email || "", address: c.address || "", notes: c.notes || "" }),
  deleteCustomer: (id) => remove("customers", id),
  saveVehicle: (v) => upsert("vehicles", { id: v.id, customer_id: v.customer_id, year: v.year || "", make: v.make || "", model: v.model || "", vin: (v.vin || "").toUpperCase(), plate: v.plate || "", notes: v.notes || "" }),
  deleteVehicle: (id) => remove("vehicles", id),

  saveDoc: (d) => upsert("documents", docToDb(d)).then(dbToDoc),
  deleteDoc: (id) => remove("documents", id),

  saveExpense: (e) => upsert("expenses", expenseToDb(e)).then(dbToExpense),
  deleteExpense: (id) => remove("expenses", id),

  saveSettings: (data) => upsert("settings", { id: "main", data }),
};
