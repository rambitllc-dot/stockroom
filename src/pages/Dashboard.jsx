import { useApp } from "../store.jsx";
import { C, Stat, Pill, SectionTitle, Notice, Empty } from "../ui/kit.jsx";
import { buildReport, PAY_PT } from "../lib/calc.js";
import { rangeFor } from "./Finance.jsx";
import { itemTitle } from "./Inventory.jsx";
import { money, dateBR, num } from "../lib/format.js";

export default function Dashboard({ go }) {
  const { items, docs, expenses, settings, customers } = useApp();
  const [from, to] = rangeFor("month");
  const r = buildReport(docs, expenses, from, to, settings);
  const tires = items.filter((i) => i.category === "Tires");
  const out = items.filter((i) => i.quantity <= 0);
  const low = items.filter((i) => i.quantity > 0 && i.quantity <= i.lowStockThreshold);
  const stockValue = items.reduce((s, i) => s + num(i.price) * Math.max(0, num(i.quantity)), 0);
  const stockCost = items.reduce((s, i) => s + num(i.cost) * Math.max(0, num(i.quantity)), 0);
  const recent = docs.filter((d) => d.type === "invoice" && d.status !== "void").slice(0, 5);
  const setupMissing = !settings.company.address || !settings.company.ein;

  return (
    <div className="page">
      {setupMissing && (
        <div style={{ marginBottom: 14 }}>
          <Notice kind="amber">Complete o cadastro da empresa (endereço e EIN) em <b style={{ cursor: "pointer", textDecoration: "underline" }} onClick={() => go("settings")}>Configurações</b> para que apareça nos documentos.</Notice>
        </div>
      )}

      <SectionTitle>Este mês</SectionTitle>
      <div className="stats">
        <Stat label="Vendas (sem impostos)" value={money(r.subtotal)} color={C.blue} onClick={() => go("finance")} sub={r.invoices.length + " fatura(s)"} />
        <Stat label="Lucro bruto" value={money(r.grossProfit)} color={C.green} onClick={() => go("finance")} />
        <Stat label="Tire Fee a pagar ao estado" value={money(r.tireFeeOwed)} color={C.amber} onClick={() => go("finance")} />
        <Stat label="A receber" value={money(r.openTotal)} color={r.openTotal ? C.amber : C.mute} onClick={() => go("sales")} />
      </div>

      <SectionTitle>Estoque</SectionTitle>
      <div className="stats">
        <Stat label="Produtos" value={items.length} color={C.blue} onClick={() => go("inventory")} />
        <Stat label="Pneus (unidades)" value={tires.reduce((s, i) => s + num(i.quantity), 0)} color={C.violet} onClick={() => go("inventory")} />
        <Stat label="Valor do estoque" value={money(stockValue)} color={C.green} sub={"custo " + money(stockCost)} />
        <Stat label="Estoque baixo" value={low.length} color={C.amber} onClick={() => go("inventory")} />
        <Stat label="Sem estoque" value={out.length} color={C.red} onClick={() => go("inventory")} />
        <Stat label="Clientes" value={customers.length} color={C.blue} onClick={() => go("customers")} />
      </div>

      <div className="cols">
        <div>
          <SectionTitle>⚠ Alertas de estoque</SectionTitle>
          {out.length + low.length === 0 && <Empty>Tudo em ordem ✓</Empty>}
          {[...out.map((i) => ({ i, t: "out" })), ...low.map((i) => ({ i, t: "low" }))].slice(0, 8).map(({ i, t }) => (
            <div key={i.id} className="row-card" onClick={() => go("inventory")} style={{ borderColor: t === "out" ? "#7f1d1d" : "#78350f", background: t === "out" ? "#130000" : "#130a00" }}>
              <div style={{ minWidth: 0, fontSize: 14 }}>{itemTitle(i)}</div>
              <span className="bebas" style={{ fontSize: 16, color: t === "out" ? C.red : C.amber }}>{t === "out" ? "SEM ESTOQUE" : i.quantity + " restantes"}</span>
            </div>
          ))}
        </div>
        <div>
          <SectionTitle>Últimas faturas</SectionTitle>
          {recent.length === 0 && <Empty>Nenhuma fatura ainda.</Empty>}
          {recent.map((d) => (
            <div key={d.id} className="row-card" onClick={() => go("sales")}>
              <div>
                <div style={{ fontSize: 14 }}>{d.number} · {(d.customerSnap && d.customerSnap.name) || "Cliente avulso"}</div>
                <div style={{ fontSize: 11, color: C.mute, marginTop: 2 }}>{dateBR(d.date)} · {d.status === "paid" ? PAY_PT[d.paymentMethod] : "em aberto"}</div>
              </div>
              <div className="bebas" style={{ fontSize: 22, color: C.amber }}>{money(d.total)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
