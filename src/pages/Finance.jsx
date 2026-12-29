import { useState } from "react";
import { useApp } from "../store.jsx";
import { C, TextField, SelectField, Btn, Modal, Empty, Notice, Stat, SectionTitle } from "../ui/kit.jsx";
import { buildReport, PAY_METHODS, PAY_PT } from "../lib/calc.js";
import { money, dateBR, today, num } from "../lib/format.js";

export const EXPENSE_CATEGORIES = ["Aluguel", "Utilidades (luz/água/internet)", "Salários", "Descarte de pneus (custo)", "Equipamentos e ferramentas", "Manutenção", "Marketing", "Combustível / veículo", "Seguro", "Impostos e licenças", "Outros"];

const pad = (n) => (n < 10 ? "0" + n : "" + n);
const ymd = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
export function rangeFor(kind, custom) {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth();
  if (kind === "month") return [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0))];
  if (kind === "lastmonth") return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))];
  if (kind === "30") return [ymd(new Date(y, m, n.getDate() - 29)), ymd(n)];
  if (kind === "year") return [y + "-01-01", y + "-12-31"];
  if (kind === "all") return ["", ""];
  return [custom.from, custom.to];
}

function ExpenseForm({ initial, onClose }) {
  const { saveExpense, deleteExpense, showToast } = useApp();
  const [e, setE] = useState(initial || { date: today(), category: EXPENSE_CATEGORIES[0], description: "", amount: "", paymentMethod: "cash" });
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setE((p) => ({ ...p, [k]: v }));
  const save = async () => {
    if (!num(e.amount)) return showToast("Informe o valor", "error");
    setSaving(true);
    try { await saveExpense({ ...e, amount: num(e.amount) }); showToast("Despesa salva"); onClose(); }
    catch (er) { showToast("Erro: " + er.message, "error"); }
    finally { setSaving(false); }
  };
  return (
    <Modal title={e.id ? "EDITAR DESPESA" : "NOVA DESPESA"} onClose={onClose} z={70} width={460}
      footer={<div style={{ display: "flex", gap: 8 }}>
        {e.id && <Btn kind="danger" onClick={async () => { if (window.confirm("Excluir despesa?")) { try { await deleteExpense(e.id); onClose(); } catch (er) { showToast("Erro: " + er.message, "error"); } } }}>🗑</Btn>}
        <Btn kind="ghost" onClick={onClose} style={{ flex: 1 }}>Cancelar</Btn>
        <Btn onClick={save} disabled={saving} style={{ flex: 2 }}>{saving ? "SALVANDO…" : "SALVAR"}</Btn>
      </div>}>
      <div style={{ display: "grid", gap: 12 }}>
        <div className="g2">
          <TextField label="Data" type="date" value={e.date} onChange={set("date")} />
          <TextField label="Valor ($)" required type="number" value={e.amount} onChange={set("amount")} />
        </div>
        <SelectField label="Categoria" value={e.category} onChange={set("category")} options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
        <TextField label="Descrição" value={e.description} onChange={set("description")} />
        <SelectField label="Pago com" value={e.paymentMethod || ""} onChange={set("paymentMethod")} options={[{ value: "", label: "—" }, ...PAY_METHODS.map((m) => ({ value: m, label: PAY_PT[m] }))]} />
        <Notice kind="blue">Não lance a compra de pneus aqui: o custo deles já entra no lucro quando o estoque é baixado na venda. Use esta tela para aluguel, salários, ferramentas etc.</Notice>
      </div>
    </Modal>
  );
}

const PERIODS = [["month", "Este mês"], ["lastmonth", "Mês passado"], ["30", "Últimos 30 dias"], ["year", "Este ano"], ["all", "Tudo"], ["custom", "Personalizado"]];

export default function FinancePage() {
  const { docs, expenses, settings, showToast } = useApp();
  const [sub, setSub] = useState("report");
  const [period, setPeriod] = useState("month");
  const [custom, setCustom] = useState({ from: today(), to: today() });
  const [expForm, setExpForm] = useState(null);
  const [from, to] = rangeFor(period, custom);
  const r = buildReport(docs, expenses, from, to, settings);
  const chip = (on) => ({ padding: "7px 14px", borderRadius: 20, cursor: "pointer", fontSize: 12, background: on ? C.amber : "#161616", border: "1px solid " + (on ? C.amber : C.line2), color: on ? "#000" : C.dim, whiteSpace: "nowrap" });

  const run = (fn, label) => {
    import("../lib/export.js").then((m) => fn(m)).catch((e) => { console.error(e); showToast("Erro ao exportar " + label + ": " + e.message, "error"); });
  };

  const Line = ({ a, b, bold, color, sub: s }) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid " + C.line, fontSize: 13, fontWeight: bold ? 700 : 400, color: color || (bold ? C.text : C.dim) }}>
      <span>{a}{s && <span style={{ display: "block", fontSize: 10, color: C.mute, fontWeight: 400 }}>{s}</span>}</span><span>{b}</span>
    </div>
  );

  return (
    <div className="page">
      <div className="scroll-x" style={{ marginBottom: 12 }}>
        <button onClick={() => setSub("report")} style={chip(sub === "report")}>Relatórios</button>
        <button onClick={() => setSub("expenses")} style={chip(sub === "expenses")}>Despesas</button>
      </div>

      <div className="scroll-x" style={{ marginBottom: period === "custom" ? 8 : 14 }}>
        {PERIODS.map(([v, l]) => <button key={v} onClick={() => setPeriod(v)} style={chip(period === v)}>{l}</button>)}
      </div>
      {period === "custom" && (
        <div className="g2" style={{ marginBottom: 14 }}>
          <TextField label="De" type="date" value={custom.from} onChange={(v) => setCustom({ ...custom, from: v })} />
          <TextField label="Até" type="date" value={custom.to} onChange={(v) => setCustom({ ...custom, to: v })} />
        </div>
      )}

      {sub === "report" && (
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <Btn kind="info" onClick={() => run((m) => m.exportReportPdf(r, settings.company.name), "PDF")}>⬇ PDF</Btn>
            <Btn kind="green" onClick={() => run((m) => m.exportReportXlsx(r), "Excel")}>⬇ EXCEL</Btn>
            <div style={{ alignSelf: "center", fontSize: 11, color: C.mute }}>{r.invoices.length} fatura(s) paga(s) no período</div>
          </div>

          <div className="stats">
            <Stat label="Vendas (sem impostos)" value={money(r.subtotal)} color={C.blue} />
            <Stat label="Lucro bruto" value={money(r.grossProfit)} color={C.green} />
            <Stat label="Despesas" value={money(r.expensesTotal)} color={C.red} />
            <Stat label="Lucro líquido" value={money(r.netProfit)} color={r.netProfit >= 0 ? C.green : C.red} />
          </div>

          <div className="cols">
            <div className="card">
              <SectionTitle>Como chegamos no lucro</SectionTitle>
              <Line a="Vendas (subtotal)" b={money(r.subtotal)} />
              <Line a="(−) Custo dos pneus/produtos" b={money(-r.cost)} sub="baixa automática do estoque" />
              <Line a="(+) Taxa de descarte" b={money(r.disposalFee)} />
              <Line a="(+) Taxa de reciclagem TPMS" b={money(r.tpmsFee)} />
              <Line a="(+) 1,5% retido da Tire Fee" b={money(r.tireFeeRetained)} />
              <Line a="(−) Taxas Venmo / cartão" b={money(-r.payFees)} />
              <Line a="Lucro bruto" b={money(r.grossProfit)} bold color={C.green} />
              <Line a="(−) Despesas" b={money(-r.expensesTotal)} />
              <Line a="Lucro líquido" b={money(r.netProfit)} bold color={r.netProfit >= 0 ? C.green : C.red} />
            </div>

            <div style={{ display: "grid", gap: 16 }}>
              <div className="card">
                <SectionTitle>California Tire Fee</SectionTitle>
                <Line a="Pneus novos com taxa" b={r.tireFeeCount} />
                <Line a="Total cobrado dos clientes" b={money(r.tireFee)} />
                <Line a="1,5% que fica com a loja" b={money(r.tireFeeRetained)} />
                <Line a="A pagar ao estado" b={money(r.tireFeeOwed)} bold color={C.amber} />
              </div>
              <div className="card">
                <SectionTitle>Dinheiro de terceiros</SectionTitle>
                <Line a="Sales Tax cobrado" b={money(r.salesTax)} sub="a repassar ao estado — não é lucro" />
                <Line a="Total recebido dos clientes" b={money(r.total)} sub="com impostos e taxas" />
                <Line a="Faturas em aberto" b={money(r.openTotal)} sub="ainda a receber" color={r.openTotal ? C.amber : undefined} />
              </div>
            </div>
          </div>

          <div className="card" style={{ marginTop: 16, overflowX: "auto" }}>
            <SectionTitle>Por forma de pagamento</SectionTitle>
            <table className="tbl"><thead><tr><th>Forma</th><th className="r">Faturas</th><th className="r">Total</th><th className="r">Taxas</th></tr></thead>
              <tbody>{PAY_METHODS.map((m) => <tr key={m}><td>{PAY_PT[m]}</td><td className="r">{r.byMethod[m].count}</td><td className="r">{money(r.byMethod[m].total)}</td><td className="r" style={{ color: r.byMethod[m].fee ? C.red : C.mute }}>{money(r.byMethod[m].fee)}</td></tr>)}</tbody>
            </table>
          </div>

          <div className="card" style={{ marginTop: 16, overflowX: "auto" }}>
            <SectionTitle>Faturas pagas</SectionTitle>
            {r.invoices.length === 0 ? <Empty>Nenhuma venda neste período</Empty> : (
              <table className="tbl"><thead><tr><th>Data</th><th>Fatura</th><th>Cliente</th><th>Pgto</th><th className="r">Subtotal</th><th className="r">Total</th></tr></thead>
                <tbody>{r.invoices.map((d) => <tr key={d.id}><td>{dateBR(d.date)}</td><td>{d.number}</td><td>{(d.customerSnap && d.customerSnap.name) || ""}</td><td>{PAY_PT[d.paymentMethod]}</td><td className="r">{money(d.totals && d.totals.subtotal)}</td><td className="r">{money(d.total)}</td></tr>)}</tbody>
              </table>
            )}
          </div>
        </>
      )}

      {sub === "expenses" && (
        <>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, gap: 8, flexWrap: "wrap" }}>
            <div><span style={{ fontSize: 11, color: C.mute }}>TOTAL NO PERÍODO </span><span className="bebas" style={{ fontSize: 26, color: C.red }}>{money(r.expensesTotal)}</span></div>
            <Btn onClick={() => setExpForm({ date: today(), category: EXPENSE_CATEGORIES[0], description: "", amount: "", paymentMethod: "cash" })}>+ NOVA DESPESA</Btn>
          </div>
          {Object.keys(r.byCategory).length > 0 && (
            <div className="card" style={{ marginBottom: 12 }}>
              <SectionTitle>Por categoria</SectionTitle>
              {Object.keys(r.byCategory).sort((a, b) => r.byCategory[b] - r.byCategory[a]).map((k) => <Line key={k} a={k} b={money(r.byCategory[k])} />)}
            </div>
          )}
          {r.expenses.length === 0 && <Empty>Nenhuma despesa neste período</Empty>}
          {[...r.expenses].reverse().map((e) => (
            <div key={e.id} className="row-card" onClick={() => setExpForm({ ...e, amount: String(e.amount) })}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14 }}>{e.category}</div>
                <div style={{ fontSize: 11, color: C.mute }}>{dateBR(e.date)}{e.description ? " · " + e.description : ""}{e.paymentMethod ? " · " + PAY_PT[e.paymentMethod] : ""}</div>
              </div>
              <div className="bebas" style={{ fontSize: 22, color: C.red }}>{money(e.amount)}</div>
            </div>
          ))}
        </>
      )}
      {expForm && <ExpenseForm initial={expForm.id ? expForm : expForm} onClose={() => setExpForm(null)} />}
    </div>
  );
}
