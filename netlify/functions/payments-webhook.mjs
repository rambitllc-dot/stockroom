// Square calls this when a customer pays. URL to register in Square:
//   https://<your-site>/.netlify/functions/payments-webhook?provider=square
import { PROVIDERS } from "./lib/providers.mjs";
import { sb } from "./lib/supabase.mjs";
import { paymentFee } from "../../src/lib/calc.js";
import { mergeSettings } from "../../src/lib/calc.js";

const ok = (m = "ok") => new Response(m, { status: 200 });

export default async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  try {
    const provider = new URL(req.url).searchParams.get("provider") || "square";
    const adapter = PROVIDERS[provider];
    if (!adapter) return new Response("unknown provider", { status: 400 });

    const rawBody = await req.text();
    const ev = adapter.parseWebhook({ rawBody, headers: req.headers });
    if (!ev.ok) return new Response(ev.error, { status: 401 });
    if (!ev.paid || !ev.orderId) return ok("ignored");

    const rows = await sb("/documents?data->payment->>orderId=eq." + encodeURIComponent(ev.orderId) + "&select=*");
    const doc = rows[0];
    if (!doc) return ok("no matching invoice");
    if (doc.status !== "open") return ok("already handled"); // paid/void: idempotent

    const data = doc.data || {};
    const paidCents = ev.amountCents || 0;
    const settingsRow = (await sb("/settings?id=eq.main&select=data"))[0];
    const settings = mergeSettings(settingsRow && settingsRow.data);
    const payFee = paymentFee(Number(doc.total), "card", settings);
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }); // YYYY-MM-DD

    const short = data.payment && paidCents < data.payment.amountCents;
    await sb("/documents?id=eq." + encodeURIComponent(doc.id), {
      method: "PATCH",
      body: short
        ? { data: { ...data, payment: { ...data.payment, status: "partial", paymentId: ev.paymentId, paidCents } } }
        : { status: "paid", payment_method: "card", data: { ...data, paidDate: today, payFee, payment: { ...data.payment, status: "paid", paymentId: ev.paymentId, paidCents, paidAt: new Date().toISOString() } } },
    });
    return ok();
  } catch (e) {
    return new Response("error: " + e.message, { status: 500 });
  }
};
