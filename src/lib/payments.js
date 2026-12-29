// Talks to the Netlify functions. The processor (Square today) is chosen on the server.
export async function createPaymentLink(docId) {
  const res = await fetch("/.netlify/functions/create-payment-link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ docId }),
  });
  let j = {};
  try { j = await res.json(); } catch { /* not json */ }
  if (!res.ok) throw new Error(j.error || "Falha ao criar o link (" + res.status + "). O app precisa estar publicado no Netlify.");
  return j.payment;
}
