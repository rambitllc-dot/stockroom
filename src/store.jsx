import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { db } from "./lib/db.js";
import { mergeSettings, stockUsage } from "./lib/calc.js";
import { uid, today } from "./lib/format.js";

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const replaceOrAdd = (list, row) => (list.some((x) => x.id === row.id) ? list.map((x) => (x.id === row.id ? row : x)) : [row, ...list]);

export function useStore() {
  const [st, setSt] = useState({
    loading: true, error: "", items: [], fields: [], customers: [], vehicles: [], docs: [], expenses: [], settings: mergeSettings(null),
  });
  const [toast, setToastState] = useState(null);

  const showToast = useCallback((msg, type = "success") => {
    setToastState({ msg, type });
    setTimeout(() => setToastState(null), 3200);
  }, []);

  const load = useCallback(async () => {
    try {
      const d = await db.loadAll();
      setSt({ loading: false, error: "", ...d, settings: mergeSettings(d.settings) });
    } catch (e) {
      console.error(e);
      setSt((s) => ({ ...s, loading: false, error: e.message || "Erro de conexão", errorRaw: e.raw || "" }));
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  // pick up online payments when the user comes back to the app
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [load]);

  const patch = (fn) => setSt((s) => ({ ...s, ...fn(s) }));

  const actions = {
    reload: load,

    async saveItem(item) {
      const saved = await db.saveItem({ ...item, id: item.id || uid(), createdAt: item.createdAt || today() });
      patch((s) => ({ items: replaceOrAdd(s.items, saved) }));
      return saved;
    },
    async deleteItem(id) {
      await db.deleteItem(id);
      patch((s) => ({ items: s.items.filter((i) => i.id !== id) }));
    },
    async saveFields(fields) {
      const saved = await db.replaceFields(fields);
      patch(() => ({ fields: saved }));
    },

    async saveCustomer(c) {
      const saved = await db.saveCustomer({ ...c, id: c.id || uid() });
      patch((s) => ({ customers: replaceOrAdd(s.customers, saved).sort((a, b) => (a.name || "").localeCompare(b.name || "")) }));
      return saved;
    },
    async deleteCustomer(id) {
      await db.deleteCustomer(id);
      patch((s) => ({ customers: s.customers.filter((c) => c.id !== id), vehicles: s.vehicles.filter((v) => v.customer_id !== id) }));
    },
    async saveVehicle(v) {
      const saved = await db.saveVehicle({ ...v, id: v.id || uid() });
      patch((s) => ({ vehicles: s.vehicles.some((x) => x.id === saved.id) ? s.vehicles.map((x) => (x.id === saved.id ? saved : x)) : [...s.vehicles, saved] }));
      return saved;
    },
    async deleteVehicle(id) {
      await db.deleteVehicle(id);
      patch((s) => ({ vehicles: s.vehicles.filter((v) => v.id !== id) }));
    },

    // Saves the document, then moves stock by the DIFFERENCE between what the
    // previous version took out of stock and what this version takes out.
    async saveDoc(doc) {
      const prev = st.docs.find((d) => d.id === doc.id);
      const saved = await db.saveDoc(doc);
      patch((s) => ({ docs: replaceOrAdd(s.docs, saved) }));

      const before = stockUsage(prev), after = stockUsage(saved);
      const ids = Object.keys({ ...before, ...after });
      const failed = [];
      for (const id of ids) {
        const delta = (before[id] || 0) - (after[id] || 0); // + returns to stock, - takes out
        if (!delta) continue;
        try {
          const q = await db.adjustStock(id, delta);
          patch((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, quantity: typeof q === "number" ? q : i.quantity + delta } : i)) }));
        } catch (e) {
          console.error(e);
          failed.push(id);
        }
      }
      return { doc: saved, stockFailed: failed };
    },
    async deleteDoc(id) {
      await db.deleteDoc(id);
      patch((s) => ({ docs: s.docs.filter((d) => d.id !== id) }));
    },

    async saveExpense(e) {
      const saved = await db.saveExpense({ ...e, id: e.id || uid() });
      patch((s) => ({ expenses: replaceOrAdd(s.expenses, saved).sort((a, b) => (a.date < b.date ? 1 : -1)) }));
    },
    async deleteExpense(id) {
      await db.deleteExpense(id);
      patch((s) => ({ expenses: s.expenses.filter((e) => e.id !== id) }));
    },

    async saveSettings(settings) {
      await db.saveSettings(settings);
      patch(() => ({ settings: mergeSettings(settings) }));
    },
  };

  return { ...st, ...actions, toast, showToast };
}
