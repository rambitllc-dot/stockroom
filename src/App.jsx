import { useState } from "react";
import { Ctx, useStore } from "./store.jsx";
import { CSS, C, Btn, Spinner, ErrorBoundary, Notice } from "./ui/kit.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import InventoryPage from "./pages/Inventory.jsx";
import SalesPage from "./pages/Sales.jsx";
import CustomersPage from "./pages/Customers.jsx";
import FinancePage from "./pages/Finance.jsx";
import SettingsPage from "./pages/Settings.jsx";

const NAV = [
  ["dashboard", "◼", "Início"], ["inventory", "🛞", "Estoque"], ["sales", "🧾", "Vendas"],
  ["customers", "👤", "Clientes"], ["finance", "📊", "Financeiro"], ["settings", "⚙", "Config."],
];

function FullScreen({ children }) {
  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
      <style>{CSS}</style>
      {children}
    </div>
  );
}

export default function App() {
  const store = useStore();
  const [page, setPage] = useState("dashboard");

  if (store.loading) {
    return (
      <FullScreen>
        <div className="bebas" style={{ fontSize: 34, color: C.amber, letterSpacing: 3 }}>FOX TIRES</div>
        <div style={{ color: "#4b5563", fontSize: 13 }}>Carregando…</div>
        <Spinner />
      </FullScreen>
    );
  }

  if (store.error) {
    // The most common cause right after this update: the SQL migration was not run yet
    const needsMigration = /customers|vehicles|documents|expenses|settings|schema cache|does not exist|adjust_stock/i.test(store.error + " " + (store.errorRaw || ""));
    return (
      <FullScreen>
        <div className="bebas" style={{ fontSize: 28, color: C.red, letterSpacing: 2 }}>{needsMigration ? "FALTA UM PASSO" : "ERRO DE CONEXÃO"}</div>
        <div style={{ maxWidth: 440 }}>
          <Notice kind={needsMigration ? "amber" : "red"}>
            {needsMigration
              ? <>As novas tabelas ainda não existem no banco de dados. No Supabase, abra <b>SQL Editor</b>, cole o conteúdo do arquivo <b>migration.sql</b> e clique em <b>Run</b>. Depois recarregue esta página.</>
              : <>Não foi possível conectar ao banco de dados. Verifique a internet e tente de novo.</>}
            <div style={{ marginTop: 8, fontSize: 10, color: C.mute, wordBreak: "break-all" }}>{store.error}</div>
          </Notice>
        </div>
        <Btn big onClick={() => window.location.reload()}>RECARREGAR</Btn>
      </FullScreen>
    );
  }

  const co = store.settings.company;
  const Page = { dashboard: Dashboard, inventory: InventoryPage, sales: SalesPage, customers: CustomersPage, finance: FinancePage, settings: SettingsPage }[page];

  return (
    <Ctx.Provider value={store}>
      <style>{CSS}</style>
      <div className="wrap">
        <div style={{ position: "sticky", top: 0, background: C.bg, zIndex: 10, padding: "16px 0 10px", borderBottom: "1px solid #161616", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 10, color: C.amber, letterSpacing: 3 }}>PAINEL</div>
            <div className="bebas" style={{ fontSize: 30, letterSpacing: 2, lineHeight: 1 }}>{(co.name || "Fox Tires").toUpperCase()}</div>
          </div>
          <div style={{ fontSize: 12, color: C.dim }}>{NAV.find((n) => n[0] === page)[2]}</div>
        </div>
        <ErrorBoundary key={page}>
          <Page go={setPage} />
        </ErrorBoundary>
      </div>

      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#0d0d0d", borderTop: "1px solid #1e1e1e", display: "flex", justifyContent: "center", zIndex: 40 }}>
        <div style={{ display: "flex", width: "100%", maxWidth: 1040, padding: "8px 8px 16px" }}>
          {NAV.map(([k, icon, label]) => (
            <button key={k} onClick={() => setPage(k)} style={{ flex: 1, background: "transparent", border: "none", color: page === k ? C.amber : "#4b5563", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "4px 0" }}>
              <span style={{ fontSize: 20 }}>{icon}</span>
              <span style={{ fontSize: 10, letterSpacing: 0.5 }}>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {store.toast && (
        <div style={{ position: "fixed", bottom: 92, left: "50%", transform: "translateX(-50%)", maxWidth: "92vw", zIndex: 300,
          background: store.toast.type === "error" ? "#1a0000" : store.toast.type === "info" ? "#0a1628" : "#052e16",
          border: "1px solid " + (store.toast.type === "error" ? "#7f1d1d" : store.toast.type === "info" ? "#1e3a5f" : "#14532d"),
          color: store.toast.type === "error" ? "#fca5a5" : store.toast.type === "info" ? "#7dd3fc" : "#86efac",
          borderRadius: 12, padding: "10px 20px", fontSize: 13, animation: "slideUp .2s ease" }}>
          {store.toast.msg}
        </div>
      )}
    </Ctx.Provider>
  );
}
