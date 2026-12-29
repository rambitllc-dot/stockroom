import { useState } from "react";
import { useApp } from "../store.jsx";
import { C, TextField, AreaField, SelectField, Segmented, Btn, Pill, Modal, Empty, Notice, SectionTitle, ErrorBoundary } from "../ui/kit.jsx";
import Scanner from "../ui/Scanner.jsx";
import { CONDITIONS, CONDITION_PT, CATEGORY_PT } from "../lib/calc.js";
import { money, num, uid } from "../lib/format.js";

export const RIM_KEY = "aro__r_"; // key of the "Aro (R)" custom field you already created
const CAT_OPTS = [{ value: "Tires", label: "Pneus" }, { value: "TPMS", label: "Sensor TPMS" }, { value: "Other", label: "Outros" }];
const COND_COLORS = { New: [C.green, "#052e16"], Used: [C.violet, "#2e1065"], "Half-life": [C.blue, "#0a1628"], Remold: [C.amber, "#1a1200"] };
const condOpts = CONDITIONS.map((c) => ({ value: c, label: CONDITION_PT[c], color: COND_COLORS[c][0], bg: COND_COLORS[c][1] }));

export const itemTitle = (i) => [i.supplier, i.model, i.name].filter(Boolean).join(" ");
export const itemCond = (i) => i.condition || "New";

function CondBadge({ item }) {
  if (item.category !== "Tires") return null;
  const c = itemCond(item);
  return <Pill color={COND_COLORS[c][0]} bg={COND_COLORS[c][1]}>{CONDITION_PT[c].toUpperCase()}</Pill>;
}

function ItemRow({ item, onClick }) {
  const isOut = item.quantity <= 0, isLow = !isOut && item.quantity <= item.lowStockThreshold;
  const rim = item[RIM_KEY];
  return (
    <div className="row-card" onClick={onClick}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, flexWrap: "wrap" }}>
          <span style={{ fontSize: 14, fontWeight: 500 }}>{itemTitle(item) || "(sem nome)"}</span>
          {isOut && <Pill color={C.red} bg="#3b0000">SEM ESTOQUE</Pill>}
          {isLow && <Pill color={C.amber} bg="#451a03">BAIXO</Pill>}
          <CondBadge item={item} />
        </div>
        <div style={{ fontSize: 11, color: "#4b5563" }}>
          {CATEGORY_PT[item.category] || item.category}{rim ? " · R" + rim : ""}{item.sku ? " · " + item.sku : ""}{item.aisle ? " · " + item.aisle : ""}
        </div>
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        <div className="bebas" style={{ fontSize: 22, color: isOut ? C.red : isLow ? C.amber : C.green }}>{item.quantity}</div>
        {item.price ? <div style={{ fontSize: 11, color: C.mute }}>{money(item.price)}</div> : null}
      </div>
    </div>
  );
}

function ItemForm({ initial, onSave, onCancel, saving }) {
  const { fields, settings } = useApp();
  const [f, setF] = useState(initial);
  const [err, setErr] = useState("");
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v }));
  const isTire = f.category === "Tires";
  const hasRimField = fields.some((x) => x.key === RIM_KEY);

  const save = () => {
    if (!f.name) return setErr("Informe a medida / nome do produto.");
    if (f.quantity === "" || f.quantity == null) return setErr("Informe a quantidade.");
    if (isTire && hasRimField && !f[RIM_KEY]) return setErr("O Aro (R) é obrigatório para pneus.");
    if (isTire && !f.condition) return setErr("Escolha a condição do pneu.");
    setErr("");
    onSave({
      ...f,
      condition: isTire ? f.condition : "New",
      price: num(f.price), cost: num(f.cost), quantity: Math.round(num(f.quantity)),
      lowStockThreshold: Math.round(num(f.lowStockThreshold)), taxRate: num(f.taxRate),
    });
  };

  return (
    <Modal title={initial.id ? "EDITAR ITEM" : "NOVO ITEM"} onClose={onCancel} z={70}
      footer={<>
        {err && <div style={{ marginBottom: 10 }}><Notice kind="red">⚠ {err}</Notice></div>}
        <div style={{ display: "flex", gap: 10 }}>
          <Btn kind="ghost" onClick={onCancel} style={{ flex: 1 }}>Cancelar</Btn>
          <Btn onClick={save} disabled={saving} style={{ flex: 2 }}>{saving ? "SALVANDO…" : "SALVAR ITEM"}</Btn>
        </div>
      </>}>
      <div style={{ display: "grid", gap: 14 }}>
        <SelectField label="Categoria" value={f.category} onChange={set("category")} options={CAT_OPTS} />
        {isTire && <Segmented label="Condição" required value={f.condition || "New"} onChange={set("condition")} options={condOpts} />}
        <TextField label={isTire ? "Medida" : "Nome"} required value={f.name} onChange={set("name")} placeholder={isTire ? "Ex: 225/40R18" : ""} />
        <div className="g2">
          <TextField label="Marca" value={f.supplier} onChange={set("supplier")} placeholder="Ex: Michelin" />
          <TextField label="Modelo" value={f.model} onChange={set("model")} placeholder="Ex: Pilot Sport 4S" />
        </div>
        <TextField label="Descrição" value={f.description} onChange={set("description")} />
        <TextField label="SKU / Código de barras" value={f.sku} onChange={set("sku")} />
        <div className="g2">
          <TextField label="Preço de venda ($)" type="number" value={f.price} onChange={set("price")} />
          <TextField label="Custo ($)" type="number" value={f.cost} onChange={set("cost")} />
        </div>
        <div className="g2">
          <TextField label="Quantidade" required type="number" step="1" inputMode="numeric" value={f.quantity} onChange={set("quantity")} />
          <TextField label="Alerta de estoque baixo" type="number" step="1" inputMode="numeric" value={f.lowStockThreshold} onChange={set("lowStockThreshold")} />
        </div>
        <div className="g2">
          <TextField label="Sales Tax (%)" type="number" value={f.taxRate} onChange={set("taxRate")} hint={"Padrão: " + settings.fees.defaultTaxRate + "%"} />
          <TextField label="Localização / Corredor" value={f.aisle} onChange={set("aisle")} />
        </div>
        {fields.length > 0 && (
          <div style={{ borderTop: "1px solid #2a2a2a", paddingTop: 14, display: "grid", gap: 14 }}>
            <div style={{ fontSize: 10, color: C.amber, letterSpacing: 2 }}>CAMPOS PERSONALIZADOS</div>
            {fields.map((cf) => (
              <TextField key={cf.id} label={cf.label} required={cf.required || (cf.key === RIM_KEY && isTire)} type={cf.type === "textarea" ? "text" : cf.type}
                value={f[cf.key]} onChange={set(cf.key)} />
            ))}
          </div>
        )}
        <AreaField label="Observações" value={f.notes} onChange={set("notes")} />
      </div>
    </Modal>
  );
}

function PrintLabel({ item, onClose }) {
  const rim = item[RIM_KEY];
  return (
    <Modal title="ETIQUETA DO PNEU" onClose={onClose} width={380} z={80}
      footer={<div style={{ display: "flex", gap: 10 }}>
        <Btn kind="ghost" onClick={onClose} style={{ flex: 1 }}>Cancelar</Btn>
        <Btn onClick={() => window.print()} style={{ flex: 2 }}>🖨 IMPRIMIR</Btn>
      </div>}>
      <div id="print-label" style={{ background: "#fff", borderRadius: 12, padding: 18, color: "#000" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #000", paddingBottom: 10, marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 10, letterSpacing: 2, color: "#666" }}>{(CONDITION_PT[itemCond(item)] || "").toUpperCase()}</div>
            <div className="bebas" style={{ fontSize: 28, lineHeight: 1 }}>{item.name}</div>
            {(item.supplier || item.model) && <div style={{ fontSize: 13, marginTop: 2 }}>{[item.supplier, item.model].filter(Boolean).join(" ")}</div>}
          </div>
          <div style={{ background: "#000", color: "#fff", padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: "bold" }}>{(CONDITION_PT[itemCond(item)] || "").toUpperCase()}</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {rim && <div><div style={{ fontSize: 9, color: "#666" }}>ARO</div><div className="bebas" style={{ fontSize: 24 }}>R{rim}</div></div>}
          {item.price ? <div><div style={{ fontSize: 9, color: "#666" }}>PREÇO</div><div className="bebas" style={{ fontSize: 24 }}>{money(item.price)}</div></div> : null}
        </div>
        {item.sku && <div style={{ borderTop: "1px solid #ccc", paddingTop: 6, marginTop: 8, fontSize: 11, color: "#666" }}>SKU: {item.sku}</div>}
        {item.aisle && <div style={{ fontSize: 11, color: "#666" }}>LOCAL: {item.aisle}</div>}
      </div>
    </Modal>
  );
}

function ItemDetail({ item, onClose, onEdit, onDelete, onLabel }) {
  const { fields } = useApp();
  const isOut = item.quantity <= 0, isLow = !isOut && item.quantity <= item.lowStockThreshold;
  const margin = item.price && item.cost ? (((item.price - item.cost) / item.price) * 100).toFixed(1) : null;
  const Row = ({ label, val }) => (val != null && val !== "" ? (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: "1px solid " + C.line, gap: 12 }}>
      <span style={{ color: C.mute, fontSize: 13 }}>{label}</span><span style={{ fontSize: 13, textAlign: "right" }}>{val}</span>
    </div>) : null);
  return (
    <Modal title={itemTitle(item) || "ITEM"} onClose={onClose} z={65}
      footer={<div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Btn kind="danger" onClick={() => { if (window.confirm("Excluir este item?")) onDelete(item.id); }}>🗑 Excluir</Btn>
        {item.category === "Tires" && itemCond(item) !== "New" && <Btn kind="violet" onClick={() => onLabel(item)}>🖨 Etiqueta</Btn>}
        <Btn onClick={() => onEdit(item)} style={{ flex: 1 }}>EDITAR</Btn>
      </div>}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
        <Pill color={isOut ? C.red : isLow ? C.amber : C.green}>{isOut ? "SEM ESTOQUE" : isLow ? "ESTOQUE BAIXO" : "EM ESTOQUE"} — {item.quantity} un.</Pill>
        <CondBadge item={item} />
        {margin && <Pill color={C.blue}>MARGEM {margin}%</Pill>}
      </div>
      <Row label="Categoria" val={CATEGORY_PT[item.category]} />
      <Row label="SKU" val={item.sku} />
      <Row label="Descrição" val={item.description} />
      <Row label="Preço de venda" val={item.price ? money(item.price) : null} />
      <Row label="Custo" val={item.cost ? money(item.cost) : null} />
      <Row label="Sales Tax" val={item.taxRate != null && item.taxRate !== "" ? item.taxRate + "%" : null} />
      <Row label="Localização" val={item.aisle} />
      <Row label="Alerta de estoque" val={"≤ " + item.lowStockThreshold + " un."} />
      {fields.filter((f) => item[f.key] != null && item[f.key] !== "").map((f) => <Row key={f.id} label={f.label} val={String(item[f.key])} />)}
      {item.notes && <div style={{ paddingTop: 10, fontSize: 13, color: "#d1d5db", lineHeight: 1.5 }}>{item.notes}</div>}
    </Modal>
  );
}

export default function InventoryPage() {
  const { items, fields, settings, saveItem, deleteItem, showToast } = useApp();
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState("All");
  const [cond, setCond] = useState("All");
  const [rim, setRim] = useState("All");
  const [form, setForm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [label, setLabel] = useState(null);
  const [scan, setScan] = useState(false);
  const [saving, setSaving] = useState(false);

  const blank = (extra) => {
    const b = { name: "", description: "", sku: "", price: "", cost: "", quantity: "", lowStockThreshold: "4", category: "Tires",
      condition: "New", supplier: "", model: "", aisle: "", notes: "", taxRate: String(settings.fees.defaultTaxRate) };
    fields.forEach((f) => { b[f.key] = ""; });
    return { ...b, ...extra };
  };

  const rims = ["All"].concat(Array.from(new Set(items.map((i) => i[RIM_KEY]).filter(Boolean))).sort((a, b) => num(a) - num(b)));
  const q = search.toLowerCase();
  const list = items.filter((i) =>
    (!q || [i.name, i.sku, i.supplier, i.model].some((x) => (x || "").toLowerCase().indexOf(q) !== -1)) &&
    (cat === "All" || i.category === cat) &&
    (cond === "All" || (i.category === "Tires" && itemCond(i) === cond)) &&
    (rim === "All" || String(i[RIM_KEY]) === rim));
  const tireTotal = list.filter((i) => i.category === "Tires").reduce((s, i) => s + num(i.quantity), 0);

  const onSave = async (data) => {
    setSaving(true);
    try { await saveItem(data); showToast(data.id ? "Item atualizado" : "Item adicionado"); setForm(null); setDetail(null); }
    catch (e) { showToast("Erro ao salvar: " + e.message, "error"); }
    finally { setSaving(false); }
  };
  const onDelete = async (id) => {
    try { await deleteItem(id); setDetail(null); showToast("Item excluído", "error"); }
    catch (e) { showToast("Erro ao excluir: " + e.message, "error"); }
  };
  const onScan = (code) => {
    setScan(false);
    const found = items.find((i) => i.sku === code);
    if (found) { setDetail(found); showToast("Encontrado: " + itemTitle(found), "info"); }
    else { setForm(blank({ sku: code })); showToast("Código novo — cadastre o item", "info"); }
  };

  const chip = (on, color = C.amber) => ({ whiteSpace: "nowrap", padding: "6px 14px", borderRadius: 20, cursor: "pointer", fontSize: 12,
    background: on ? color : "#161616", border: "1px solid " + (on ? color : C.line2), color: on ? "#000" : C.dim });

  return (
    <div className="page">
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <input placeholder="🔍  Buscar medida, marca, modelo, SKU…" value={search} onChange={(e) => setSearch(e.target.value)}
          style={{ flex: "1 1 240px", background: C.card, border: "1px solid " + C.line2, borderRadius: 10, padding: "11px 14px", color: C.text, fontSize: 13, outline: "none" }} />
        <Btn kind="amber" onClick={() => setScan(true)}>📷 Escanear</Btn>
        <Btn onClick={() => setForm(blank())}>+ NOVO ITEM</Btn>
      </div>

      <div style={{ fontSize: 9, color: "#4b5563", letterSpacing: 1, marginBottom: 4 }}>CATEGORIA</div>
      <div className="scroll-x" style={{ marginBottom: 8 }}>
        {[["All", "Todas"], ["Tires", "Pneus"], ["TPMS", "Sensor TPMS"], ["Other", "Outros"]].map(([v, l]) => <button key={v} onClick={() => setCat(v)} style={chip(cat === v)}>{l}</button>)}
      </div>
      <div style={{ fontSize: 9, color: "#4b5563", letterSpacing: 1, marginBottom: 4 }}>CONDIÇÃO</div>
      <div className="scroll-x" style={{ marginBottom: 8 }}>
        <button onClick={() => setCond("All")} style={chip(cond === "All")}>Todas</button>
        {CONDITIONS.map((c) => <button key={c} onClick={() => setCond(c)} style={chip(cond === c, COND_COLORS[c][0])}>{CONDITION_PT[c]}</button>)}
      </div>
      {rims.length > 1 && <>
        <div style={{ fontSize: 9, color: "#4b5563", letterSpacing: 1, marginBottom: 4 }}>ARO</div>
        <div className="scroll-x" style={{ marginBottom: 12 }}>
          {rims.map((r) => <button key={r} onClick={() => setRim(r)} style={chip(rim === r, C.blue)}>{r === "All" ? "Todos" : "R" + r}</button>)}
        </div>
      </>}

      {list.length === 0 && <Empty>Nenhum item encontrado</Empty>}
      <div>
        {list.map((i) => <ItemRow key={i.id} item={i} onClick={() => setDetail(i)} />)}
      </div>

      {list.length > 0 && (
        <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
          <div>
            <div style={{ fontSize: 10, color: C.mute, letterSpacing: 1 }}>RESULTADO DO FILTRO</div>
            <div style={{ fontSize: 12, color: C.dim }}>{list.length} produto{list.length !== 1 ? "s" : ""}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 10, color: C.mute, letterSpacing: 1 }}>TOTAL DE PNEUS</div>
            <div className="bebas" style={{ fontSize: 30, color: C.amber }}>{tireTotal}</div>
          </div>
        </div>
      )}

      {scan && <Scanner onDetect={onScan} onClose={() => setScan(false)} />}
      {form && <ItemForm initial={form} saving={saving} onSave={onSave} onCancel={() => setForm(null)} />}
      {detail && !form && <ItemDetail item={detail} onClose={() => setDetail(null)} onEdit={(i) => { setForm({ ...blank(), ...i }); setDetail(null); }} onDelete={onDelete} onLabel={(i) => { setLabel(i); setDetail(null); }} />}
      {label && <PrintLabel item={label} onClose={() => setLabel(null)} />}
    </div>
  );
}

// ── Custom fields manager (opened from Configurações) ───────────────────────
const FIELD_TYPES = [{ value: "text", label: "Texto" }, { value: "number", label: "Número" }, { value: "date", label: "Data" }];
export function FieldManager({ onClose }) {
  const { fields, saveFields, showToast } = useApp();
  const [list, setList] = useState(fields);
  const [label, setLabel] = useState("");
  const [type, setType] = useState("text");
  const [req, setReq] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const add = () => {
    const l = label.trim();
    if (!l) return setErr("Informe o nome do campo");
    const key = l.toLowerCase().replace(/[^a-z0-9]/g, "_");
    if (list.some((f) => f.key === key)) return setErr("Esse campo já existe");
    setList([...list, { id: uid(), key, label: l, type, required: req }]);
    setLabel(""); setType("text"); setReq(false); setErr("");
  };
  const save = async () => {
    setSaving(true);
    try { await saveFields(list); showToast("Campos salvos"); onClose(); }
    catch (e) { showToast("Erro: " + e.message, "error"); }
    finally { setSaving(false); }
  };
  return (
    <Modal title="CAMPOS PERSONALIZADOS" onClose={onClose} z={75}
      footer={<div style={{ display: "flex", gap: 10 }}>
        <Btn kind="ghost" onClick={onClose} style={{ flex: 1 }}>Cancelar</Btn>
        <Btn onClick={save} disabled={saving} style={{ flex: 2 }}>{saving ? "SALVANDO…" : "SALVAR CAMPOS"}</Btn>
      </div>}>
      <SectionTitle>Seus campos</SectionTitle>
      {list.length === 0 && <div style={{ color: "#4b5563", fontSize: 12, marginBottom: 10 }}>Nenhum campo ainda.</div>}
      {list.map((f) => (
        <div key={f.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: C.card2, border: "1px solid #2a2a2a", borderRadius: 10, padding: "10px 14px", marginBottom: 8 }}>
          <span style={{ fontSize: 13 }}>{f.label} <span style={{ color: C.mute, fontSize: 11 }}>({f.type}){f.required ? " *" : ""}</span></span>
          <Btn kind="danger" onClick={() => { if (window.confirm("Remover campo? Os dados salvos nos itens são mantidos.")) setList(list.filter((x) => x.id !== f.id)); }} style={{ padding: "4px 10px", fontSize: 13 }}>Remover</Btn>
        </div>
      ))}
      <div style={{ background: "#0d0d0d", border: "1px dashed #2d2d2d", borderRadius: 12, padding: 14, marginTop: 8, display: "grid", gap: 10 }}>
        <TextField label="Novo campo" value={label} onChange={(v) => { setLabel(v); setErr(""); }} placeholder='Ex: "Garantia (milhas)"' />
        <div className="g2">
          <SelectField label="Tipo" value={type} onChange={setType} options={FIELD_TYPES} />
          <label style={{ display: "flex", alignItems: "flex-end", gap: 8, paddingBottom: 10, fontSize: 12, color: C.dim, cursor: "pointer" }}>
            <input type="checkbox" checked={req} onChange={(e) => setReq(e.target.checked)} style={{ accentColor: C.amber, width: 16, height: 16 }} /> Obrigatório
          </label>
        </div>
        {err && <div style={{ color: C.red, fontSize: 12 }}>{err}</div>}
        <Btn kind="amber" onClick={add}>+ ADICIONAR CAMPO</Btn>
      </div>
    </Modal>
  );
}
