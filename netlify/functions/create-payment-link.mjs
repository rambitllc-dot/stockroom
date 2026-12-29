import { PROVIDERS, DEFAULT_PROVIDER } from "./lib/providers.mjs";
import { sb } from "./lib/supabase.mjs";

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json" } });

export default async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  try {
    const { docId } = await req.json();
    if (!docId) return json({ error: "docId required" }, 400);

    const rows = await sb("/documents?id=eq." + encodeURIComponent(docId) + "&select=*");
    const doc = rows[0];
    if (!doc) return json({ error: "Fatura não encontrada. Salve a fatura primeiro." }, 404);
    if (doc.type !== "invoice") return json({ error: "Só faturas podem ter link de pagamento." }, 400);
    if (doc.status !== "open") return json({ error: "A fatura precisa estar em aberto (não paga / anulada)." }, 400);

    const settingsRow = (await sb("/settings?id=eq.main&select=data"))[0];
    const provider = (settingsRow && settingsRow.data && settingsRow.data.payments && settingsRow.data.payments.provider) || DEFAULT_PROVIDER;
    const adapter = PROVIDERS[provider];
    if (!adapter) return json({ error: "Processador desconhecido: " + provider }, 400);
    if (!adapter.configured()) return json({ error: "Square ainda não está configurado no Netlify (faltam as variáveis SQUARE_ACCESS_TOKEN e SQUARE_LOCATION_ID)." }, 400);

    const amountCents = Math.round(Number(doc.total) * 100);
    if (!(amountCents > 0)) return json({ error: "Total inválido" }, 400);
    const data = doc.data || {};
    const origin = req.headers.get("origin") || new URL(req.url).origin;
    const company = (settingsRow && settingsRow.data && settingsRow.data.company && settingsRow.data.company.name) || "Invoice";

    const link = await adapter.createLink({
      amountCents,
      title: company + " - Invoice " + doc.number,
      referenceId: doc.number,
      redirectUrl: origin,
      buyerEmail: data.customerSnap && data.customerSnap.email,
    });

    const payment = { provider, url: link.url, linkId: link.linkId, orderId: link.orderId, amountCents, status: "pending", createdAt: new Date().toISOString() };
    await sb("/documents?id=eq." + encodeURIComponent(docId), { method: "PATCH", body: { data: { ...data, payment } } });
    return json({ payment });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
};
