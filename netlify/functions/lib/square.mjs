// Square adapter. Every processor adapter exports the same two functions:
//   createLink({ amountCents, title, referenceId, redirectUrl, buyerEmail }) -> { url, linkId, orderId }
//   parseWebhook({ rawBody, headers }) -> { ok, paid, orderId, paymentId, amountCents } | { ok:false, error }
import crypto from "node:crypto";

const base = () => (process.env.SQUARE_ENV === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com");

export function configured() {
  return !!(process.env.SQUARE_ACCESS_TOKEN && process.env.SQUARE_LOCATION_ID);
}

export async function createLink({ amountCents, title, referenceId, redirectUrl, buyerEmail }) {
  const body = {
    idempotency_key: crypto.randomUUID(),
    order: {
      location_id: process.env.SQUARE_LOCATION_ID,
      reference_id: referenceId,
      line_items: [{ name: title, quantity: "1", base_price_money: { amount: amountCents, currency: "USD" } }],
    },
    checkout_options: { redirect_url: redirectUrl, ask_for_shipping_address: false },
  };
  if (buyerEmail) body.pre_populated_data = { buyer_email: buyerEmail };
  const res = await fetch(base() + "/v2/online-checkout/payment-links", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.SQUARE_ACCESS_TOKEN, "Square-Version": "2024-12-18", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.payment_link) {
    const msg = (j.errors && j.errors[0] && (j.errors[0].detail || j.errors[0].code)) || "HTTP " + res.status;
    throw new Error("Square: " + msg);
  }
  return { url: j.payment_link.url, linkId: j.payment_link.id, orderId: j.payment_link.order_id };
}

export function parseWebhook({ rawBody, headers }) {
  const key = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
  const url = process.env.SQUARE_WEBHOOK_URL;
  if (!key || !url) return { ok: false, error: "webhook not configured" };
  const sig = headers.get("x-square-hmacsha256-signature") || "";
  const expected = crypto.createHmac("sha256", key).update(url + rawBody).digest("base64");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, error: "bad signature" };
  const ev = JSON.parse(rawBody);
  const pay = ev && ev.data && ev.data.object && ev.data.object.payment;
  if (!pay) return { ok: true, paid: false };
  return { ok: true, paid: pay.status === "COMPLETED", orderId: pay.order_id, paymentId: pay.id, amountCents: pay.amount_money && pay.amount_money.amount };
}
