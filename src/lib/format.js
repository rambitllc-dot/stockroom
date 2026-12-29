// Small helpers with no browser-specific APIs (safe on old Android Chrome)

export const uid = () =>
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });

const pad = (n) => (n < 10 ? "0" + n : "" + n);

// Local date (not UTC) so a sale at 6pm Pacific is not dated tomorrow
export const today = () => {
  const d = new Date();
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
};

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const money = (n) => {
  const v = round2(Number(n) || 0);
  const neg = v < 0;
  const s = Math.abs(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-$" : "$") + s;
};

// 2026-12-29 -> 12/29/2026 (US format, used on customer documents)
export const dateUS = (iso) => {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return m + "/" + d + "/" + y;
};

// 2026-12-29 -> 29/12/2026 (Portuguese UI)
export const dateBR = (iso) => {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return d + "/" + m + "/" + y;
};

export const num = (v) => {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
};
