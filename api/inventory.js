import { fetchAllInventory, updateInventoryProduct } from "../lib/orders.js";

const ALLOWED_ORIGINS = [
  "https://ontogod.xyz",
  "https://www.ontogod.xyz",
  "http://localhost:5173",
  "http://localhost:3000",
];

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (
    origin &&
    (ALLOWED_ORIGINS.includes(origin) || origin.endsWith(".vercel.app"))
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else {
    res.setHeader("Access-Control-Allow-Origin", "*");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export default async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method === "GET") {
    const inventory = await fetchAllInventory();
    return res.status(200).json({ ok: true, inventory });
  }

  if (req.method === "POST") {
    try {
      const body =
        typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      const { productId, sizeStockMap, adminPassword } = body;
      const expectedPw = process.env.CREATORS_PASSWORD || "OTG2025";
      if (adminPassword && adminPassword !== expectedPw) {
        return res.status(401).json({ ok: false, error: "Unauthorized" });
      }
      const ok = await updateInventoryProduct(productId, sizeStockMap);
      return res.status(ok ? 200 : 502).json({ ok });
    } catch (err) {
      return res.status(500).json({ ok: false, error: "Server error" });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}
