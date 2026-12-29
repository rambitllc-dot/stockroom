import React from "react";

export const C = {
  bg: "#0a0a0a", card: "#111", card2: "#161616", line: "#1e1e1e", line2: "#2d2d2d",
  text: "#f3f4f6", dim: "#9ca3af", mute: "#6b7280", amber: "#f59e0b", green: "#4ade80",
  red: "#ef4444", blue: "#38bdf8", violet: "#a78bfa",
};

export const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Mono:wght@400;500&display=swap');
*{box-sizing:border-box;margin:0;padding:0;}
html,body{background:${C.bg};color:${C.text};font-family:'DM Mono',monospace;-webkit-font-smoothing:antialiased;}
body{display:block !important;min-width:320px;}
#root{max-width:none !important;margin:0 !important;padding:0 !important;text-align:left !important;width:100% !important;}
::-webkit-scrollbar{width:6px;height:6px;} ::-webkit-scrollbar-track{background:#111;} ::-webkit-scrollbar-thumb{background:#2d2d2d;border-radius:3px;}
input,select,textarea,button{font-family:inherit;}
input[type=number]::-webkit-inner-spin-button{opacity:.4;}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes slideUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
@keyframes spin{to{transform:rotate(360deg)}}
.wrap{max-width:1040px;margin:0 auto;padding:0 16px 110px;}
.page{animation:fadeIn .25s ease;padding-top:16px;}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:18px;}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:12px;}
.g3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;}
.g4{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start;}
@media(max-width:640px){.g3,.g4{grid-template-columns:1fr 1fr;} .cols{grid-template-columns:1fr;} .hide-sm{display:none !important;}}
@media(max-width:380px){.g2{grid-template-columns:1fr;}}
.card{background:${C.card};border:1px solid ${C.line};border-radius:14px;padding:16px;}
.row-card{background:${C.card};border:1px solid ${C.line};border-radius:14px;padding:13px 15px;margin-bottom:8px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:12px;transition:border-color .15s;}
.row-card:hover{border-color:${C.line2};}
.scroll-x{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;}
.tbl{width:100%;border-collapse:collapse;font-size:12px;}
.tbl th{color:${C.mute};text-align:left;font-weight:500;padding:8px 8px;border-bottom:1px solid ${C.line2};font-size:10px;letter-spacing:1px;text-transform:uppercase;white-space:nowrap;}
.tbl td{padding:8px;border-bottom:1px solid ${C.line};white-space:nowrap;}
.tbl .r{text-align:right;}
.bebas{font-family:'Bebas Neue',sans-serif;letter-spacing:1px;}
@media print{body *{visibility:hidden;} #print-label,#print-label *{visibility:visible;} #print-label{position:fixed;top:20px;left:20px;right:20px;border-radius:0;}}
`;

export const inputStyle = {
  background: "#1a1a1a", border: "1px solid " + C.line2, borderRadius: 8, padding: "10px 12px",
  color: C.text, fontSize: 14, outline: "none", width: "100%", transition: "border-color .2s",
};
const labelStyle = { fontSize: 11, color: C.dim, textTransform: "uppercase", letterSpacing: 1, marginBottom: 4, display: "block" };
const focus = (e) => (e.target.style.borderColor = C.amber);
const blur = (e) => (e.target.style.borderColor = C.line2);

export function TextField({ label, value, onChange, type = "text", placeholder, required, hint, list, maxLength, step, inputMode, disabled }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      {label && <label style={labelStyle}>{label}{required ? " *" : ""}</label>}
      <input
        type={type} value={value == null ? "" : value} placeholder={placeholder} list={list} maxLength={maxLength}
        step={type === "number" ? step || "any" : undefined}
        inputMode={inputMode || (type === "number" ? "decimal" : undefined)} disabled={disabled}
        onChange={(e) => onChange(e.target.value)} onFocus={focus} onBlur={blur} style={inputStyle}
      />
      {hint && <div style={{ fontSize: 10, color: C.mute, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

export function AreaField({ label, value, onChange, rows = 3, placeholder }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {label && <label style={labelStyle}>{label}</label>}
      <textarea value={value || ""} rows={rows} placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        onFocus={focus} onBlur={blur} style={{ ...inputStyle, resize: "vertical" }} />
    </div>
  );
}

export function SelectField({ label, value, onChange, options, required }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
      {label && <label style={labelStyle}>{label}{required ? " *" : ""}</label>}
      <select value={value == null ? "" : value} onChange={(e) => onChange(e.target.value)} style={inputStyle}>
        {options.map((o) => (<option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </div>
  );
}

// Toggle buttons, e.g. Novo / Usado / Meia-vida / Remold
export function Segmented({ label, value, onChange, options, required }) {
  return (
    <div>
      {label && <label style={labelStyle}>{label}{required ? " *" : ""}</label>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {options.map((o) => {
          const on = value === o.value;
          return (
            <button key={o.value} type="button" onClick={() => onChange(o.value)}
              style={{ flex: "1 1 70px", padding: "10px 8px", borderRadius: 8, cursor: "pointer", fontSize: 13,
                border: "2px solid " + (on ? o.color || C.amber : C.line2),
                background: on ? (o.bg || "#1a1200") : "#1a1a1a", color: on ? o.color || C.amber : C.mute }}>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const BTN = {
  primary: { background: C.amber, color: "#000", border: "none" },
  ghost: { background: "#1a1a1a", color: C.dim, border: "1px solid " + C.line2 },
  danger: { background: "#1a0000", color: C.red, border: "1px solid #7f1d1d" },
  info: { background: "#0f172a", color: C.blue, border: "1px solid #1e3a5f" },
  amber: { background: "#1a1200", color: C.amber, border: "1px solid " + C.amber },
  violet: { background: "#2e1065", color: C.violet, border: "1px solid #7c3aed" },
  green: { background: "#052e16", color: C.green, border: "1px solid #14532d" },
};
export function Btn({ children, onClick, kind = "primary", disabled, style, big, type = "button" }) {
  return (
    <button type={type} onClick={onClick} disabled={disabled}
      style={{ ...BTN[kind], borderRadius: 10, padding: big ? "13px 18px" : "9px 14px", cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "'Bebas Neue',sans-serif", fontSize: big ? 18 : 16, letterSpacing: 1, opacity: disabled ? 0.6 : 1, whiteSpace: "nowrap", ...style }}>
      {children}
    </button>
  );
}

export function Pill({ children, color = C.dim, bg = "#1a1a1a", border }) {
  return (
    <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 20, fontSize: 10, color, background: bg,
      border: "1px solid " + (border || color + "55"), whiteSpace: "nowrap" }}>{children}</span>
  );
}

export function Stat({ label, value, color = C.blue, onClick, sub }) {
  return (
    <div onClick={onClick} className="card" style={{ cursor: onClick ? "pointer" : "default", padding: 14 }}>
      <div style={{ fontSize: 10, color: C.mute, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>{label}</div>
      <div className="bebas" style={{ fontSize: 28, color }}>{value}</div>
      {sub && <div style={{ fontSize: 10, color: C.mute, marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

export const SectionTitle = ({ children, right }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "6px 0 10px" }}>
    <div style={{ fontSize: 11, color: C.mute, letterSpacing: 2, textTransform: "uppercase" }}>{children}</div>
    {right}
  </div>
);

export function Empty({ children }) {
  return <div style={{ textAlign: "center", color: "#4b5563", padding: 36, fontSize: 13 }}>{children}</div>;
}

export function Notice({ children, kind = "amber" }) {
  const k = { amber: ["#130a00", "#78350f", "#fbbf24"], red: ["#130000", "#7f1d1d", "#fca5a5"], blue: ["#0a1628", "#1e3a5f", "#7dd3fc"], green: ["#052e16", "#14532d", "#86efac"] }[kind];
  return <div style={{ padding: "10px 14px", background: k[0], border: "1px solid " + k[1], borderRadius: 8, color: k[2], fontSize: 12, lineHeight: 1.5 }}>{children}</div>;
}

// Full-screen scrollable overlay (same approach that already works on Android)
export function Modal({ title, onClose, children, width = 560, z = 60, footer }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: z, overflowY: "auto", background: "rgba(0,0,0,.85)", padding: 14 }}>
      <div style={{ maxWidth: width, margin: "0 auto", background: "#111", border: "1px solid #2a2a2a", borderRadius: 20, padding: 20,
        boxShadow: "0 25px 60px rgba(0,0,0,.8)", animation: "slideUp .2s ease" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, gap: 10 }}>
          <span className="bebas" style={{ fontSize: 24, color: C.amber, letterSpacing: 2 }}>{title}</span>
          <button onClick={onClose} style={{ background: "transparent", border: "none", color: C.mute, fontSize: 22, cursor: "pointer" }}>✕</button>
        </div>
        {children}
        {footer && <div style={{ marginTop: 18 }}>{footer}</div>}
      </div>
    </div>
  );
}

export class ErrorBoundary extends React.Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(e) { return { error: e && e.message ? e.message : String(e) }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 20, background: "#130000", border: "1px solid #7f1d1d", borderRadius: 12, margin: 16, color: "#fca5a5", fontSize: 12, wordBreak: "break-all" }}>
          <div className="bebas" style={{ fontSize: 18, color: C.red, marginBottom: 8 }}>ERRO NA TELA</div>
          {this.state.error}
          <div style={{ marginTop: 12 }}><Btn kind="ghost" onClick={() => this.setState({ error: null })}>Tentar novamente</Btn></div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function Spinner() {
  return <div style={{ width: 40, height: 40, border: "3px solid #1e1e1e", borderTop: "3px solid " + C.amber, borderRadius: "50%", animation: "spin 1s linear infinite" }} />;
}
