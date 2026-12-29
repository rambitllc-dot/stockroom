import { useState } from "react";
import { useApp } from "../store.jsx";
import { C, TextField, AreaField, Btn, Pill, Modal, Empty, Notice, SectionTitle } from "../ui/kit.jsx";
import { MAKES, VEHICLES, vinLooksValid, vehicleLabel } from "../lib/vehicles.js";
import { money, dateBR } from "../lib/format.js";

const DOC_PT = { quote: "Orçamento", workorder: "Ordem de Serviço", invoice: "Fatura" };

export function VehicleForm({ customerId, initial, onClose, onSaved }) {
  const { saveVehicle, showToast } = useApp();
  const [v, setV] = useState(initial || { customer_id: customerId, year: "", make: "", model: "", vin: "", plate: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (val) => setV((p) => ({ ...p, [k]: val }));
  const models = VEHICLES[v.make] || [];
  const save = async () => {
    if (!v.make && !v.model && !v.vin) return setErr("Informe ao menos marca, modelo ou VIN.");
    setSaving(true);
    try { const saved = await saveVehicle({ ...v, vin: (v.vin || "").toUpperCase().trim() }); showToast("Veículo salvo"); if (onSaved) onSaved(saved); onClose(); }
    catch (e) { showToast("Erro: " + e.message, "error"); }
    finally { setSaving(false); }
  };
  return (
    <Modal title={initial ? "EDITAR VEÍCULO" : "NOVO VEÍCULO"} onClose={onClose} z={85} width={460}
      footer={<div style={{ display: "flex", gap: 10 }}>
        <Btn kind="ghost" onClick={onClose} style={{ flex: 1 }}>Cancelar</Btn>
        <Btn onClick={save} disabled={saving} style={{ flex: 2 }}>{saving ? "SALVANDO…" : "SALVAR VEÍCULO"}</Btn>
      </div>}>
      <datalist id="makes">{MAKES.map((m) => <option key={m} value={m} />)}</datalist>
      <datalist id="models">{models.map((m) => <option key={m} value={m} />)}</datalist>
      <div style={{ display: "grid", gap: 12 }}>
        <div className="g3">
          <TextField label="Ano" type="number" step="1" inputMode="numeric" value={v.year} onChange={set("year")} placeholder="2021" />
          <TextField label="Marca" value={v.make} onChange={set("make")} list="makes" placeholder="Ford" />
          <TextField label="Modelo" value={v.model} onChange={set("model")} list="models" placeholder="F-150" />
        </div>
        <TextField label="VIN" value={v.vin} onChange={(x) => set("vin")(x.toUpperCase())} maxLength={17} placeholder="17 caracteres"
          hint={v.vin && !vinLooksValid(v.vin) ? "⚠ VIN normalmente tem 17 caracteres (sem I, O ou Q). Confira." : "Opcional"} />
        <TextField label="Placa" value={v.plate} onChange={set("plate")} />
        <AreaField label="Observações" rows={2} value={v.notes} onChange={set("notes")} />
        {err && <Notice kind="red">{err}</Notice>}
      </div>
    </Modal>
  );
}

export function CustomerEditor({ customer, onClose, onSaved }) {
  const { saveCustomer, deleteCustomer, deleteVehicle, vehicles, docs, showToast } = useApp();
  const [c, setC] = useState(customer || { name: "", phone: "", email: "", address: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [vForm, setVForm] = useState(null);
  const set = (k) => (v) => setC((p) => ({ ...p, [k]: v }));
  const myVehicles = c.id ? vehicles.filter((v) => v.customer_id === c.id) : [];
  const myDocs = c.id ? docs.filter((d) => d.customerId === c.id) : [];

  const save = async () => {
    if (!c.name.trim()) return showToast("Informe o nome do cliente", "error");
    setSaving(true);
    try {
      const saved = await saveCustomer({ ...c, name: c.name.trim() });
      setC(saved);
      showToast(c.id ? "Cliente atualizado" : "Cliente salvo — agora adicione os veículos", "success");
      if (onSaved) onSaved(saved);
    } catch (e) { showToast("Erro: " + e.message, "error"); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!window.confirm("Excluir este cliente e seus veículos? As faturas antigas continuam salvas.")) return;
    try { await deleteCustomer(c.id); showToast("Cliente excluído", "error"); onClose(); }
    catch (e) { showToast("Erro: " + e.message, "error"); }
  };

  return (
    <Modal title={c.id ? "CLIENTE" : "NOVO CLIENTE"} onClose={onClose} z={70} width={620}>
      <div style={{ display: "grid", gap: 12 }}>
        <TextField label="Nome" required value={c.name} onChange={set("name")} />
        <div className="g2">
          <TextField label="Telefone" type="tel" value={c.phone} onChange={set("phone")} />
          <TextField label="E-mail" type="email" value={c.email} onChange={set("email")} />
        </div>
        <TextField label="Endereço" value={c.address} onChange={set("address")} />
        <AreaField label="Observações" rows={2} value={c.notes} onChange={set("notes")} />
        <div style={{ display: "flex", gap: 8 }}>
          {c.id && <Btn kind="danger" onClick={remove}>🗑 Excluir</Btn>}
          <Btn onClick={save} disabled={saving} style={{ flex: 1 }}>{saving ? "SALVANDO…" : "SALVAR CLIENTE"}</Btn>
        </div>
      </div>

      <div style={{ borderTop: "1px solid #2a2a2a", marginTop: 18, paddingTop: 12 }}>
        <SectionTitle right={c.id && <Btn kind="amber" onClick={() => setVForm("new")} style={{ padding: "5px 12px", fontSize: 14 }}>+ VEÍCULO</Btn>}>Veículos</SectionTitle>
        {!c.id && <Notice kind="blue">Salve o cliente primeiro para poder adicionar veículos.</Notice>}
        {c.id && myVehicles.length === 0 && <div style={{ color: "#4b5563", fontSize: 12 }}>Nenhum veículo cadastrado.</div>}
        {myVehicles.map((v) => (
          <div key={v.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: C.card2, border: "1px solid #2a2a2a", borderRadius: 10, padding: "10px 14px", marginBottom: 8, gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14 }}>{vehicleLabel(v) || "(sem descrição)"}</div>
              <div style={{ fontSize: 11, color: C.mute, wordBreak: "break-all" }}>{v.vin ? "VIN " + v.vin : ""}{v.plate ? " · Placa " + v.plate : ""}</div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <Btn kind="ghost" onClick={() => setVForm(v)} style={{ padding: "4px 10px", fontSize: 13 }}>Editar</Btn>
              <Btn kind="danger" onClick={async () => { if (window.confirm("Excluir veículo?")) { try { await deleteVehicle(v.id); } catch (e) { showToast("Erro: " + e.message, "error"); } } }} style={{ padding: "4px 10px", fontSize: 13 }}>✕</Btn>
            </div>
          </div>
        ))}
      </div>

      {c.id && myDocs.length > 0 && (
        <div style={{ borderTop: "1px solid #2a2a2a", marginTop: 14, paddingTop: 12 }}>
          <SectionTitle>Histórico</SectionTitle>
          {myDocs.slice(0, 12).map((d) => (
            <div key={d.id} style={{ display: "flex", justifyContent: "space-between", padding: "7px 0", borderBottom: "1px solid " + C.line, fontSize: 12 }}>
              <span>{d.number} · {DOC_PT[d.type]} · {dateBR(d.date)}</span>
              <span>{money(d.total)}</span>
            </div>
          ))}
        </div>
      )}

      {vForm && <VehicleForm customerId={c.id} initial={vForm === "new" ? null : vForm} onClose={() => setVForm(null)} />}
    </Modal>
  );
}

export default function CustomersPage() {
  const { customers, vehicles } = useApp();
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState(null);
  const q = search.toLowerCase();
  const list = customers.filter((c) => {
    if (!q) return true;
    const vs = vehicles.filter((v) => v.customer_id === c.id).map((v) => vehicleLabel(v) + " " + (v.vin || "") + " " + (v.plate || "")).join(" ");
    return [c.name, c.phone, c.email, vs].some((x) => (x || "").toLowerCase().indexOf(q) !== -1);
  });
  return (
    <div className="page">
      <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        <input placeholder="🔍  Buscar nome, telefone, veículo, VIN…" value={search} onChange={(e) => setSearch(e.target.value)}
          style={{ flex: "1 1 240px", background: C.card, border: "1px solid " + C.line2, borderRadius: 10, padding: "11px 14px", color: C.text, fontSize: 13, outline: "none" }} />
        <Btn onClick={() => setEdit("new")}>+ NOVO CLIENTE</Btn>
      </div>
      {list.length === 0 && <Empty>{customers.length === 0 ? "Nenhum cliente ainda. Toque em + NOVO CLIENTE." : "Nenhum cliente encontrado"}</Empty>}
      {list.map((c) => {
        const vs = vehicles.filter((v) => v.customer_id === c.id);
        return (
          <div key={c.id} className="row-card" onClick={() => setEdit(c)}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15 }}>{c.name}</div>
              <div style={{ fontSize: 11, color: C.mute, marginTop: 3 }}>{[c.phone, c.email].filter(Boolean).join(" · ") || "Sem contato"}</div>
              {vs.length > 0 && <div style={{ fontSize: 11, color: "#4b5563", marginTop: 3 }}>{vs.map(vehicleLabel).filter(Boolean).join(" · ")}</div>}
            </div>
            <Pill color={C.blue}>{vs.length} veíc.</Pill>
          </div>
        );
      })}
      {edit && <CustomerEditor customer={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
