import { useState } from "react";
import { useApp } from "../store.jsx";
import { C, TextField, Btn, Notice, SectionTitle } from "../ui/kit.jsx";
import { FieldManager } from "./Inventory.jsx";
import { CONDITIONS, CONDITION_PT } from "../lib/calc.js";
import { today } from "../lib/format.js";

// Shrinks the uploaded logo so it stays small in the database and on the PDF
function resizeLogo(file, cb, onError) {
  const reader = new FileReader();
  reader.onerror = () => onError("Não foi possível ler a imagem");
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => onError("Imagem inválida (use PNG ou JPG)");
    img.onload = () => {
      const k = Math.min(1, 480 / img.width);
      const w = Math.round(img.width * k), h = Math.round(img.height * k);
      const cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      const ctx = cv.getContext("2d");
      const png = file.type === "image/png";
      if (!png) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
      ctx.drawImage(img, 0, 0, w, h);
      cb(cv.toDataURL(png ? "image/png" : "image/jpeg", 0.9), w, h);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export default function SettingsPage() {
  const { settings, saveSettings, items, fields, customers, vehicles, docs, expenses, showToast } = useApp();
  const [s, setS] = useState(settings);
  const [saving, setSaving] = useState(false);
  const [showFields, setShowFields] = useState(false);
  const co = (k) => (v) => setS((p) => ({ ...p, company: { ...p.company, [k]: v } }));
  const fe = (k) => (v) => setS((p) => ({ ...p, fees: { ...p.fees, [k]: v } }));
  const pa = (k) => (v) => setS((p) => ({ ...p, payments: { ...p.payments, [k]: v } }));
  const n = (v) => (v === "" || v == null ? 0 : parseFloat(v) || 0);

  const save = async () => {
    setSaving(true);
    try {
      await saveSettings({
        company: s.company,
        fees: { ...s.fees, tireFee: n(s.fees.tireFee), tireFeeRetainPct: n(s.fees.tireFeeRetainPct), disposalFee: n(s.fees.disposalFee), tpmsPct: n(s.fees.tpmsPct), tpmsCap: n(s.fees.tpmsCap), defaultTaxRate: n(s.fees.defaultTaxRate) },
        payments: { venmoPct: n(s.payments.venmoPct), venmoFixed: n(s.payments.venmoFixed), cardPct: n(s.payments.cardPct), cardFixed: n(s.payments.cardFixed) },
      });
      showToast("Configurações salvas");
    } catch (e) { showToast("Erro ao salvar: " + e.message, "error"); }
    finally { setSaving(false); }
  };

  const toggleCond = (c) => setS((p) => {
    const cur = p.fees.tireFeeConditions || [];
    return { ...p, fees: { ...p.fees, tireFeeConditions: cur.indexOf(c) !== -1 ? cur.filter((x) => x !== c) : [...cur, c] } };
  });

  const backup = () => {
    const json = JSON.stringify({ version: 3, exportedAt: new Date().toISOString(), settings, customFields: fields, items, customers, vehicles, documents: docs, expenses }, null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "foxtires-backup-" + today() + ".json"; a.click(); URL.revokeObjectURL(url);
    showToast("Backup baixado ✓");
  };

  const logoUp = (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    resizeLogo(f, (data, w, h) => setS((p) => ({ ...p, company: { ...p.company, logo: data, logoW: w, logoH: h } })), (m) => showToast(m, "error"));
  };

  return (
    <div className="page" style={{ display: "grid", gap: 16, maxWidth: 760 }}>
      <div className="card">
        <SectionTitle>Empresa (aparece nos documentos em inglês)</SectionTitle>
        <div style={{ display: "grid", gap: 12 }}>
          <TextField label="Nome da empresa" value={s.company.name} onChange={co("name")} />
          <TextField label="Endereço (EUA)" value={s.company.address} onChange={co("address")} placeholder="123 Main St" />
          <div className="g3">
            <TextField label="Cidade" value={s.company.city} onChange={co("city")} />
            <TextField label="Estado" value={s.company.state} onChange={co("state")} maxLength={2} />
            <TextField label="ZIP" value={s.company.zip} onChange={co("zip")} inputMode="numeric" />
          </div>
          <div className="g2">
            <TextField label="Telefone" type="tel" value={s.company.phone} onChange={co("phone")} />
            <TextField label="E-mail" type="email" value={s.company.email} onChange={co("email")} />
          </div>
          <div className="g2">
            <TextField label="EIN" value={s.company.ein} onChange={co("ein")} placeholder="XX-XXXXXXX" />
            <label style={{ display: "flex", alignItems: "flex-end", gap: 8, paddingBottom: 10, fontSize: 12, color: C.dim, cursor: "pointer" }}>
              <input type="checkbox" checked={!!s.company.showEin} onChange={(e) => co("showEin")(e.target.checked)} style={{ accentColor: C.amber, width: 16, height: 16 }} /> Mostrar EIN nos documentos
            </label>
          </div>
          <TextField label="Mensagem no rodapé dos documentos (inglês)" value={s.company.footer} onChange={co("footer")} hint="Dica: coloque aqui seu Zelle / Venmo para o cliente pagar." />
          <div>
            <div style={{ fontSize: 11, color: C.dim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Logomarca Fox Tires</div>
            {s.company.logo
              ? <div style={{ background: "#fff", borderRadius: 10, padding: 10, display: "inline-block", marginBottom: 8 }}><img src={s.company.logo} alt="logo" style={{ maxHeight: 70, maxWidth: 220, display: "block" }} /></div>
              : <div style={{ fontSize: 12, color: C.mute, marginBottom: 8 }}>Sem logo — os documentos usam o nome da empresa com um símbolo de pneu.</div>}
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input type="file" accept="image/png,image/jpeg" onChange={logoUp} style={{ color: C.dim, fontSize: 12 }} />
              {s.company.logo && <Btn kind="danger" onClick={() => setS((p) => ({ ...p, company: { ...p.company, logo: "", logoW: 0, logoH: 0 } }))} style={{ padding: "4px 10px", fontSize: 13 }}>Remover</Btn>}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <SectionTitle>Taxas e impostos</SectionTitle>
        {n(s.fees.defaultTaxRate) === 0 && <div style={{ marginBottom: 12 }}><Notice kind="amber">O Sales Tax padrão está em 0%. Informe a alíquota do seu condado e/ou ajuste o % em cada item do estoque.</Notice></div>}
        <div style={{ display: "grid", gap: 12 }}>
          <TextField label="Sales Tax padrão para novos itens (%)" type="number" value={s.fees.defaultTaxRate} onChange={fe("defaultTaxRate")} hint="Cada item pode ter o seu próprio %, definido no cadastro do estoque." />
          <div className="g2">
            <TextField label="California Tire Fee por pneu ($)" type="number" value={s.fees.tireFee} onChange={fe("tireFee")} />
            <TextField label="% da Tire Fee que fica com a loja" type="number" value={s.fees.tireFeeRetainPct} onChange={fe("tireFeeRetainPct")} />
          </div>
          <div>
            <div style={{ fontSize: 11, color: C.dim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Condições que pagam a Tire Fee</div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
              {CONDITIONS.map((c) => (
                <label key={c} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: C.dim, cursor: "pointer" }}>
                  <input type="checkbox" checked={(s.fees.tireFeeConditions || []).indexOf(c) !== -1} onChange={() => toggleCond(c)} style={{ accentColor: C.amber, width: 16, height: 16 }} /> {CONDITION_PT[c]}
                </label>
              ))}
            </div>
          </div>
          <TextField label="Taxa de descarte por pneu velho ($)" type="number" value={s.fees.disposalFee} onChange={fe("disposalFee")} hint="Cobrada só quando a venda marca “cliente deixou o pneu velho”." />
          <div className="g2">
            <TextField label="Reciclagem TPMS (% do sensor)" type="number" value={s.fees.tpmsPct} onChange={fe("tpmsPct")} />
            <TextField label="Máximo por sensor ($)" type="number" value={s.fees.tpmsCap} onChange={fe("tpmsCap")} />
          </div>
        </div>
      </div>

      <div className="card">
        <SectionTitle>Taxas de pagamento (descontadas do lucro)</SectionTitle>
        <div style={{ display: "grid", gap: 12 }}>
          <div className="g2">
            <TextField label="Venmo — %" type="number" value={s.payments.venmoPct} onChange={pa("venmoPct")} />
            <TextField label="Venmo — fixo por venda ($)" type="number" value={s.payments.venmoFixed} onChange={pa("venmoFixed")} />
          </div>
          <div className="g2">
            <TextField label="Cartão — %" type="number" value={s.payments.cardPct} onChange={pa("cardPct")} />
            <TextField label="Cartão — fixo por venda ($)" type="number" value={s.payments.cardFixed} onChange={pa("cardFixed")} />
          </div>
          <div style={{ fontSize: 11, color: C.mute }}>Dinheiro e Zelle não têm taxa. Confira os valores no seu contrato do Venmo / maquininha.</div>
        </div>
      </div>

      <Btn big onClick={save} disabled={saving}>{saving ? "SALVANDO…" : "SALVAR CONFIGURAÇÕES"}</Btn>

      <div className="card">
        <SectionTitle>Ferramentas</SectionTitle>
        <div style={{ display: "grid", gap: 10 }}>
          <Btn kind="amber" onClick={() => setShowFields(true)}>⚙ CAMPOS PERSONALIZADOS DO ESTOQUE</Btn>
          <Btn kind="info" onClick={backup}>⬇ BAIXAR BACKUP COMPLETO (JSON)</Btn>
        </div>
      </div>
      {showFields && <FieldManager onClose={() => setShowFields(false)} />}
    </div>
  );
}
