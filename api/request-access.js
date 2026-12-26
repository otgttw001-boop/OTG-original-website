import { requestSiteAccess } from "../lib/orders.js";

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
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export default async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const result = await requestSiteAccess(body.email, body.name, body.handle);
    if (!result.ok) {
      return res.status(result.error ? 400 : 502).json({
        ok: false,
        error: result.error || "Could not send password request",
      });
    }
    return res.status(200).json(result);
  } catch (err) {
    console.error("Request access error:", err);
    return res.status(500).json({ ok: false, error: "Server error" });
  }
}
