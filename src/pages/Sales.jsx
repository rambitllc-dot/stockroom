import { useState } from "react";
import { useApp } from "../store.jsx";
import { C, TextField, AreaField, SelectField, Segmented, Btn, Pill, Modal, Empty, Notice, SectionTitle } from "../ui/kit.jsx";
import Scanner from "../ui/Scanner.jsx";
import { CustomerEditor, VehicleForm } from "./Customers.jsx";
import { itemTitle, itemCond } from "./Inventory.jsx";
import { computeTotals, paymentFee, nextNumber, stockUsage, lineAmount, CONDITION_EN, CONDITION_PT, PAY_METHODS, PAY_PT } from "../lib/calc.js";
import { vehicleLabel } from "../lib/vehicles.js";
import { createPaymentLink } from "../lib/payments.js";
import { money, dateBR, today, num, uid } from "../lib/format.js";

const TYPE_PT = { quote: "Orçamento", workorder: "Ordem de Serviço", invoice: "Fatura" };
const TYPE_PLURAL = { quote: "Orçamentos", workorder: "Ordens de Serviço", invoice: "Faturas" };
const STATUS_OPTS = {
  quote: [["open", "Aberto"], ["accepted", "Aprovado"], ["declined", "Recusado"]],
  workorder: [["open", "Em andamento"], ["done", "Concluída"]],
  invoice: [["paid", "Paga"], ["open", "Em aberto (a receber)"], ["void", "Anulada"]],
};
const STATUS_PT = { open: "Aberto", accepted: "Aprovado", declined: "Recusado", done: "Concluída", paid: "Paga", void: "Anulada" };
const STATUS_COLOR = { open: C.amber, accepted: C.green, declined: C.red, done: C.green, paid: C.green, void: C.mute };
const SERVICE_PRESETS = [
  ["Montagem e balanceamento", "Mount & Balance"], ["Reparo de furo", "Flat Repair"], ["Rodízio de pneus", "Tire Rotation"],
  ["Alinhamento", "Alignment"], ["Serviço TPMS", "TPMS Service"], ["Válvula nova", "Valve Stem Replacement"],
  ["Atendimento móvel", "Mobile Service Fee"], ["Mão de obra", "Labor"],
];

function blankDoc(type, docs) {
  return { id: uid(), type, number: nextNumber(docs, type), status: type === "invoice" ? "paid" : "open", date: today(),
    customerId: "", vehicleId: "", lines: [], opts: { leftOldTires: false, oldTireCount: "" }, notes: "", mileage: "", paymentMethod: "cash", isNew: true };
}

function itemLine(item, settings) {
  const isTire = item.category === "Tires";
  const desc = itemTitle(item) + (isTire ? " (" + CONDITION_EN[itemCond(item)] + ")" : "");
  return { id: uid(), kind: "item", itemId: item.id, category: item.category, condition: itemCond(item), desc, qty: 1,
    unitPrice: num(item.price), unitCost: num(item.cost), taxRate: item.taxRate != null && item.taxRate !== "" ? num(item.taxRate) : settings.fees.defaultTaxRate };
}

// ── Pick products from stock (or scan a barcode) ────────────────────────────
function ItemPicker({ onPick, onClose }) {
  const { items } = useApp();
  const [q, setQ] = useState("");
  const [scan, setScan] = useState(false);
  const s = q.toLowerCase();
  const list = items.filter((i) => !s || [i.name, i.sku, i.supplier, i.model].some((x) => (x || "").toLowerCase().indexOf(s) !== -1)).slice(0, 60);
  return (
    <Modal title="ADICIONAR DO ESTOQUE" onClose={onClose} z={90} width={560}>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input autoFocus placeholder="🔍  Medida, marca, modelo, SKU…" value={q} onChange={(e) => setQ(e.target.value)}
          style={{ flex: 1, background: C.card, border: "1px solid " + C.line2, borderRadius: 10, padding: "11px 14px", color: C.text, fontSize: 13, outline: "none" }} />
        <Btn kind="amber" onClick={() => setScan(true)}>📷</Btn>
      </div>
      {list.length === 0 && <Empty>Nada encontrado</Empty>}
      {list.map((i) => (
        <div key={i.id} className="row-card" onClick={() => onPick(i)}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14 }}>{itemTitle(i)}</div>
            <div style={{ fontSize: 11, color: C.mute }}>{i.category === "Tires" ? CONDITION_PT[itemCond(i)] + " · " : ""}{i.sku || ""}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 14, color: C.green }}>{money(i.price)}</div>
            <div style={{ fontSize: 11, color: i.quantity <= 0 ? C.red : C.mute }}>estoque: {i.quantity}</div>
          </div>
        </div>
      ))}
      {scan && <Scanner onClose={() => setScan(false)} onDetect={(code) => { setScan(false); const f = items.find((i) => i.sku === code); if (f) onPick(f); else setQ(code); }} />}
    </Modal>
  );
}

function TotalsPanel({ t, doc, payFee }) {
  const R = ({ a, b, bold, color, big }) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: big ? 16 : 13, fontWeight: bold ? 700 : 400, color: color || (bold ? C.text : C.dim) }}>
      <span>{a}</span><span>{b}</span>
    </div>
  );
  return (
    <div className="card" style={{ background: "#0d0d0d" }}>
      <R a="Subtotal" b={money(t.subtotal)} />
      <R a="Sales Tax" b={money(t.salesTax)} />
      {t.tireFee > 0 && <R a={"Taxa de Pneus da Califórnia (" + t.tireFeeCount + " × " + money(t.tireFeeRate) + ")"} b={money(t.tireFee)} />}
      {t.disposalFee > 0 && <R a={"Taxa de descarte (" + t.disposalCount + " × " + money(t.disposalFeeRate) + ")"} b={money(t.disposalFee)} />}
      {t.tpmsFee > 0 && <R a="Taxa de reciclagem TPMS" b={money(t.tpmsFee)} />}
      <div style={{ borderTop: "1px solid " + C.line2, marginTop: 6, paddingTop: 6 }}>
        <R a={doc.type === "quote" ? "TOTAL ESTIMADO" : "TOTAL"} b={money(t.total)} bold big color={C.amber} />
      </div>
      {doc.type === "invoice" && doc.status === "paid" && payFee > 0 && (
        <>
          <R a={"Taxa " + PAY_PT[doc.paymentMethod] + " (custo da loja)"} b={"-" + money(payFee)} color={C.red} />
          <R a="Líquido recebido" b={money(t.total - payFee)} />
        </>
      )}
    </div>
  );
}

function DocEditor({ initial, onClose, onSwitch }) {
  const { settings, items, customers, vehicles, docs, saveDoc, deleteDoc, showToast, reload } = useApp();
  const [linking, setLinking] = useState(false);
  const [d, setD] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState(false);
  const [custEdit, setCustEdit] = useState(false);
  const [vehEdit, setVehEdit] = useState(false);
  const [customService, setCustomService] = useState("");
  const set = (k) => (v) => setD((p) => ({ ...p, [k]: v }));
  const setLine = (id, k, v) => setD((p) => ({ ...p, lines: p.lines.map((l) => (l.id === id ? { ...l, [k]: v } : l)) }));
  const isVoid = d.status === "void";

  const t = computeTotals(d.lines, d.opts, settings);
  const payFee = d.type === "invoice" && d.status === "paid" ? paymentFee(t.total, d.paymentMethod, settings) : 0;
  const myVehicles = vehicles.filter((v) => v.customer_id === d.customerId);

  const customer = customers.find((c) => c.id === d.customerId);
  const vehicle = vehicles.find((v) => v.id === d.vehicleId);

  const build = () => {
    const { isNew, ...rest } = d;
    // if the customer paid online while this window was open, keep it paid
    const latest = docs.find((x) => x.id === d.id);
    const paidOnline = latest && latest.payment && latest.payment.status === "paid" && d.status === "open";
    if (paidOnline) return { ...latest, notes: d.notes };
    return {
      ...rest,
      lines: d.lines.map((l) => ({ ...l, qty: num(l.qty), unitPrice: num(l.unitPrice), taxRate: num(l.taxRate) })),
      total: t.total, totals: t, payFee,
      paidDate: d.type === "invoice" && d.status === "paid" ? d.paidDate || d.date : "",
      customerSnap: customer ? { name: customer.name, phone: customer.phone, email: customer.email, address: customer.address } : { name: "Walk-in Customer" },
      vehicleSnap: vehicle ? { year: vehicle.year, make: vehicle.make, model: vehicle.model, vin: vehicle.vin, plate: vehicle.plate } : {},
    };
  };

  const makeLink = async () => {
    setLinking(true);
    try {
      const saved = await save({ keepOpen: true });
      if (!saved) return;
      const payment = await createPaymentLink(saved.id);
      setD((p) => ({ ...p, payment, isNew: false }));
      await reload();
      showToast("Link de pagamento criado ✓");
    } catch (e) { showToast(e.message, "error"); }
    finally { setLinking(false); }
  };
  const shareLink = async (url) => {
    const text = "Invoice " + d.number + " - " + money(t.total) + ". Pay online: " + url;
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(url); showToast("Link copiado ✓");
    } catch { /* cancelled */ }
  };

  const save = async (opts = {}) => {
    if (d.lines.length === 0) { showToast("Adicione ao menos um item ou serviço", "error"); return null; }
    const doc = build();
    // stock check (invoices only): what this version needs vs what is on the shelf + what this doc already took
    if (doc.type === "invoice" && doc.status !== "void") {
      const prev = docs.find((x) => x.id === doc.id);
      const was = stockUsage(prev), need = stockUsage(doc);
      const short = Object.keys(need).filter((id) => { const it = items.find((i) => i.id === id); return it && need[id] > it.quantity + (was[id] || 0); });
      if (short.length && !window.confirm("Estoque insuficiente para: " + short.map((id) => itemTitle(items.find((i) => i.id === id))).join(", ") + ".\nSalvar mesmo assim (o estoque ficará negativo)?")) return null;
    }
    setSaving(true);
    try {
      const { doc: saved, stockFailed } = await saveDoc(doc);
      showToast(stockFailed.length ? "Salvo, mas o estoque de " + stockFailed.length + " item(ns) não foi atualizado — confira" : TYPE_PT[d.type] + " " + d.number + " salvo(a)", stockFailed.length ? "error" : "success");
      if (!opts.keepOpen) onClose();
      return saved;
    } catch (e) { showToast("Erro ao salvar: " + e.message, "error"); return null; }
    finally { setSaving(false); }
  };

  const convert = async (toType) => {
    const saved = await save({ keepOpen: true });
    if (!saved) return;
    const nd = blankDoc(toType, docs);
    onSwitch({ ...nd, customerId: d.customerId, vehicleId: d.vehicleId, mileage: d.mileage, notes: d.notes, opts: d.opts, sourceId: saved.id, sourceNumber: saved.number,
      lines: d.lines.map((l) => ({ ...l, id: uid() })), status: toType === "invoice" ? "paid" : "open" });
  };

  const voidInvoice = async () => {
    if (!window.confirm("Anular esta fatura? Os itens voltam para o estoque e ela sai dos relatórios.")) return;
    setSaving(true);
    try { await saveDoc({ ...build(), status: "void", payFee: 0 }); showToast("Fatura anulada"); onClose(); }
    catch (e) { showToast("Erro: " + e.message, "error"); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!window.confirm("Excluir este documento?")) return;
    try { await deleteDoc(d.id); showToast("Excluído", "error"); onClose(); }
    catch (e) { showToast("Erro: " + e.message, "error"); }
  };
  const pdf = () => {
    if (d.lines.length === 0) return showToast("Adicione itens antes de gerar o PDF", "error");
    import("../lib/pdf.js")
      .then((m) => m.downloadDocPdf(build(), settings))
      .catch((e) => { console.error(e); showToast("Erro ao gerar PDF: " + e.message, "error"); });
  };

  const addService = (desc) => { if (!desc.trim()) return; setD((p) => ({ ...p, lines: [...p.lines, { id: uid(), kind: "service", desc: desc.trim(), qty: 1, unitPrice: 0, taxRate: 0 }] })); setCustomService(""); };

  const title = (d.isNew ? "NOVO(A) " : "") + TYPE_PT[d.type].toUpperCase() + " " + d.number;

  return (
    <Modal title={title} onClose={onClose} z={60} width={760}>
      {d.sourceNumber && <div style={{ marginBottom: 12 }}><Notice kind="blue">Criado a partir de {d.sourceNumber}. Revise e salve.</Notice></div>}
      {isVoid && <div style={{ marginBottom: 12 }}><Notice kind="red">Fatura anulada — somente leitura. O estoque já foi devolvido.</Notice></div>}

      <div className="g3" style={{ marginBottom: 14 }}>
        <TextField label="Número" value={d.number} onChange={set("number")} />
        <TextField label="Data" type="date" value={d.date} onChange={set("date")} />
        <SelectField label="Situação" value={d.status} onChange={set("status")} options={STATUS_OPTS[d.type].filter((o) => d.isNew ? o[0] !== "void" : true).map(([v, l]) => ({ value: v, label: l }))} />
      </div>

      {/* customer + vehicle */}
      <div className="g2" style={{ marginBottom: 14 }}>
        <div>
          <SelectField label="Cliente" value={d.customerId} onChange={(v) => setD((p) => ({ ...p, customerId: v, vehicleId: "" }))}
            options={[{ value: "", label: "Cliente avulso (walk-in)" }, ...customers.map((c) => ({ value: c.id, label: c.name + (c.phone ? " · " + c.phone : "") }))]} />
          <button onClick={() => setCustEdit(true)} style={{ background: "none", border: "none", color: C.amber, cursor: "pointer", fontSize: 12, marginTop: 6 }}>+ Novo cliente</button>
        </div>
        <div>
          <SelectField label="Veículo" value={d.vehicleId} onChange={set("vehicleId")}
            options={[{ value: "", label: d.customerId ? "— escolher —" : "Escolha um cliente" }, ...myVehicles.map((v) => ({ value: v.id, label: vehicleLabel(v) + (v.vin ? " · " + v.vin.slice(-6) : "") }))]} />
          {d.customerId && <button onClick={() => setVehEdit(true)} style={{ background: "none", border: "none", color: C.amber, cursor: "pointer", fontSize: 12, marginTop: 6 }}>+ Novo veículo</button>}
        </div>
      </div>
      {d.type !== "quote" && <div style={{ marginBottom: 14 }}><TextField label="Quilometragem (mileage)" type="number" step="1" inputMode="numeric" value={d.mileage} onChange={set("mileage")} /></div>}

      {/* lines */}
      <SectionTitle right={<div style={{ display: "flex", gap: 6 }}>
        <Btn kind="amber" onClick={() => setPicker(true)} style={{ padding: "5px 12px", fontSize: 14 }} disabled={isVoid}>+ DO ESTOQUE</Btn>
      </div>}>Itens e serviços</SectionTitle>
      {d.lines.length === 0 && <div style={{ color: "#4b5563", fontSize: 12, marginBottom: 8 }}>Nenhum item ainda.</div>}
      {d.lines.map((l) => {
        const it = l.itemId ? items.find((i) => i.id === l.itemId) : null;
        return (
          <div key={l.id} style={{ background: C.card2, border: "1px solid #2a2a2a", borderRadius: 12, padding: 12, marginBottom: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <div style={{ flex: 1 }}><TextField value={l.desc} onChange={(v) => setLine(l.id, "desc", v)} /></div>
              <button onClick={() => setD((p) => ({ ...p, lines: p.lines.filter((x) => x.id !== l.id) }))} disabled={isVoid}
                style={{ background: "#1a0000", border: "1px solid #7f1d1d", color: C.red, borderRadius: 8, padding: "8px 10px", cursor: "pointer" }}>✕</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 8, alignItems: "end" }}>
              <TextField label="Qtd" type="number" step="1" inputMode="numeric" value={l.qty} onChange={(v) => setLine(l.id, "qty", v)} />
              <TextField label="Preço un." type="number" value={l.unitPrice} onChange={(v) => setLine(l.id, "unitPrice", v)} />
              <TextField label="Tax %" type="number" value={l.taxRate} onChange={(v) => setLine(l.id, "taxRate", v)} />
              <div><div style={{ fontSize: 11, color: C.dim, letterSpacing: 1, marginBottom: 4 }}>TOTAL</div><div className="bebas" style={{ fontSize: 22, color: C.green, padding: "6px 0" }}>{money(lineAmount(l))}</div></div>
            </div>
            <div style={{ fontSize: 10, color: C.mute, marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {l.kind === "service" ? <span>Serviço</span> : <span>Estoque: {it ? it.quantity : "item removido"}</span>}
              {l.category === "Tires" && <span>· {CONDITION_PT[l.condition || "New"]}{(settings.fees.tireFeeConditions || []).indexOf(l.condition || "New") !== -1 ? " · paga Tire Fee" : " · sem Tire Fee"}</span>}
              {l.category === "TPMS" && <span>· taxa de reciclagem TPMS</span>}
            </div>
          </div>
        );
      })}
      <div style={{ marginBottom: 6, fontSize: 10, color: C.mute, letterSpacing: 1 }}>SERVIÇOS RÁPIDOS (aparecem em inglês para o cliente)</div>
      <div className="scroll-x" style={{ marginBottom: 8 }}>
        {SERVICE_PRESETS.map(([pt, en]) => (
          <button key={en} disabled={isVoid} onClick={() => addService(en)} style={{ whiteSpace: "nowrap", padding: "6px 12px", borderRadius: 20, cursor: "pointer", fontSize: 12, background: "#161616", border: "1px solid " + C.line2, color: C.dim }}>+ {pt}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <div style={{ flex: 1 }}><TextField value={customService} onChange={setCustomService} placeholder="Outro serviço (escreva em inglês)…" /></div>
        <Btn kind="ghost" onClick={() => addService(customService)} disabled={isVoid}>ADICIONAR</Btn>
      </div>

      {/* fees options */}
      <div className="card" style={{ marginBottom: 14, display: "grid", gap: 10 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={!!d.opts.leftOldTires} disabled={isVoid} onChange={(e) => setD((p) => ({ ...p, opts: { ...p.opts, leftOldTires: e.target.checked } }))} style={{ accentColor: C.amber, width: 18, height: 18 }} />
          Cliente deixou o pneu velho (cobrar taxa de descarte)
        </label>
        {d.opts.leftOldTires && (
          <TextField label="Quantidade de pneus velhos" type="number" step="1" inputMode="numeric" value={d.opts.oldTireCount}
            placeholder={"Padrão: " + (t.disposalCount || 0) + " (pneus vendidos)"} onChange={(v) => setD((p) => ({ ...p, opts: { ...p.opts, oldTireCount: v } }))} />
        )}
      </div>

      {d.type === "invoice" && (
        <div style={{ marginBottom: 14 }}>
          <Segmented label="Forma de pagamento" value={d.paymentMethod} onChange={set("paymentMethod")} options={PAY_METHODS.map((m) => ({ value: m, label: PAY_PT[m] }))} />
        </div>
      )}

      {d.type === "invoice" && d.status === "open" && (
        <div className="card" style={{ marginBottom: 14 }}>
          <SectionTitle>Pagamento online (cartão)</SectionTitle>
          {d.payment && d.payment.url && Math.round(t.total * 100) === d.payment.amountCents ? (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, color: C.dim, wordBreak: "break-all" }}>{d.payment.url}</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Btn kind="info" onClick={() => shareLink(d.payment.url)}>ENVIAR / COPIAR LINK</Btn>
                <Btn kind="ghost" onClick={() => window.open(d.payment.url, "_blank")}>ABRIR</Btn>
                <Btn kind="ghost" onClick={reload}>↻ VERIFICAR PAGAMENTO</Btn>
              </div>
              <div style={{ fontSize: 11, color: C.mute }}>Quando o cliente pagar, a fatura muda para “Paga” sozinha.</div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {d.payment && d.payment.url && <Notice kind="amber">O total mudou depois que o link foi criado. Crie um novo link.</Notice>}
              <Btn kind="info" onClick={makeLink} disabled={linking}>{linking ? "CRIANDO…" : "💳 GERAR LINK DE PAGAMENTO"}</Btn>
            </div>
          )}
        </div>
      )}

      <div style={{ marginBottom: 14 }}><AreaField label="Observações (aparecem no documento, em inglês)" rows={2} value={d.notes} onChange={set("notes")} /></div>

      <TotalsPanel t={t} doc={d} payFee={payFee} />

      {/* actions */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
        <Btn kind="info" onClick={pdf}>⬇ PDF (inglês)</Btn>
        {d.type === "quote" && !d.isNew && <Btn kind="ghost" onClick={() => convert("workorder")}>→ Ordem de Serviço</Btn>}
        {(d.type === "quote" || d.type === "workorder") && !d.isNew && <Btn kind="ghost" onClick={() => convert("invoice")}>→ Fatura</Btn>}
        {!d.isNew && d.type === "invoice" && !isVoid && <Btn kind="danger" onClick={voidInvoice}>Anular</Btn>}
        {!d.isNew && d.type !== "invoice" && <Btn kind="danger" onClick={remove}>🗑</Btn>}
        <div style={{ flex: 1 }} />
        <Btn kind="ghost" onClick={onClose}>Fechar</Btn>
        {!isVoid && <Btn onClick={() => save()} disabled={saving}>{saving ? "SALVANDO…" : "SALVAR"}</Btn>}
      </div>
      {d.type === "invoice" && d.status === "paid" && <div style={{ marginTop: 10, fontSize: 11, color: C.mute }}>Ao salvar, os itens são baixados do estoque automaticamente.</div>}

      {picker && <ItemPicker onClose={() => setPicker(false)} onPick={(i) => { setD((p) => ({ ...p, lines: [...p.lines, itemLine(i, settings)] })); setPicker(false); }} />}
      {custEdit && <CustomerEditor customer={null} onClose={() => setCustEdit(false)} onSaved={(c) => setD((p) => ({ ...p, customerId: c.id, vehicleId: "" }))} />}
      {vehEdit && <VehicleForm customerId={d.customerId} onClose={() => setVehEdit(false)} onSaved={(v) => setD((p) => ({ ...p, vehicleId: v.id }))} />}
    </Modal>
  );
}

export default function SalesPage() {
  const { docs, customers, settings } = useApp();
  const [tab, setTab] = useState("invoice");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const q = search.toLowerCase();
  const list = docs.filter((d) => d.type === tab && (!q || (d.number || "").toLowerCase().indexOf(q) !== -1 || ((d.customerSnap && d.customerSnap.name) || "").toLowerCase().indexOf(q) !== -1));
  const chip = (on) => ({ padding: "8px 16px", borderRadius: 20, cursor: "pointer", fontSize: 13, background: on ? C.amber : "#161616", border: "1px solid " + (on ? C.amber : C.line2), color: on ? "#000" : C.dim, whiteSpace: "nowrap" });
  const nameOf = (d) => { const c = customers.find((x) => x.id === d.customerId); return c ? c.name : (d.customerSnap && d.customerSnap.name) || "Cliente avulso"; };

  return (
    <div className="page">
      <div className="scroll-x" style={{ marginBottom: 12 }}>
        {["invoice", "quote", "workorder"].map((t) => <button key={t} onClick={() => setTab(t)} style={chip(tab === t)}>{TYPE_PLURAL[t]}</button>)}
      </div>
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        <input placeholder="🔍  Buscar número ou cliente…" value={search} onChange={(e) => setSearch(e.target.value)}
          style={{ flex: "1 1 220px", background: C.card, border: "1px solid " + C.line2, borderRadius: 10, padding: "11px 14px", color: C.text, fontSize: 13, outline: "none" }} />
        <Btn onClick={() => setEditing(blankDoc(tab, docs))}>+ NOVA {tab === "invoice" ? "FATURA" : tab === "quote" ? "ORÇAMENTO" : "ORDEM"}</Btn>
      </div>
      {list.length === 0 && <Empty>Nenhum documento aqui ainda.</Empty>}
      {list.map((d) => (
        <div key={d.id} className="row-card" onClick={() => setEditing(d)} style={{ opacity: d.status === "void" ? 0.55 : 1 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>{d.number}</span>
              <Pill color={STATUS_COLOR[d.status]}>{STATUS_PT[d.status]}</Pill>
              {d.type === "invoice" && d.status === "paid" && <Pill color={C.blue}>{PAY_PT[d.paymentMethod]}</Pill>}
            </div>
            <div style={{ fontSize: 12, color: C.dim, marginTop: 4 }}>{nameOf(d)}{d.vehicleSnap && d.vehicleSnap.make ? " · " + vehicleLabel(d.vehicleSnap) : ""}</div>
            <div style={{ fontSize: 11, color: C.mute }}>{dateBR(d.date)}</div>
          </div>
          <div className="bebas" style={{ fontSize: 24, color: C.amber }}>{money(d.total)}</div>
        </div>
      ))}
      {editing && <DocEditor key={editing.id} initial={editing} onClose={() => setEditing(null)} onSwitch={(nd) => setEditing(nd)} />}
    </div>
  );
}
