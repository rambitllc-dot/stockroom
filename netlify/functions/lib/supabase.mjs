const URL_ = process.env.SUPABASE_URL || "https://vugqkfdweyhdtvovvnci.supabase.co";
// Prefer a server-side key; fall back to the public anon key the app already uses
const KEY = process.env.SUPABASE_SERVICE_KEY || process.env.VITE_SUPABASE_KEY || process.env.SUPABASE_ANON_KEY;

export async function sb(path, { method = "GET", body } = {}) {
  if (!KEY) throw new Error("Missing SUPABASE_SERVICE_KEY (or SUPABASE_ANON_KEY) in Netlify environment variables");
  const res = await fetch(URL_ + "/rest/v1" + path, {
    method,
    headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json", Prefer: "return=representation" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error("Supabase " + res.status + ": " + text.slice(0, 200));
  return text ? JSON.parse(text) : [];
}
