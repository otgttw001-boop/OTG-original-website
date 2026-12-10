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
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export default async function handler(req, res) {
  setCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const secretKey = process.env.BACHS_SECRET_KEY;
  if (!secretKey) {
    console.error("BACHS_SECRET_KEY is not configured");
    return res.status(500).json({ error: "Server payment configuration missing" });
  }

  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const { customer, items, total, metadata } = body;

    if (!customer?.email || !Number.isFinite(Number(total)) || Number(total) <= 0) {
      return res.status(400).json({ error: "Invalid customer or order total" });
    }

    const apiUrl =
      process.env.BACHS_API_URL ||
      (secretKey.startsWith("sk_sandbox") || secretKey.startsWith("sk_test")
        ? "https://sandbox-api.bachs.io/v1/checkout-sessions"
        : "https://api.bachs.io/v1/checkout-sessions");

    const origin =
      req.headers.origin && ALLOWED_ORIGINS.includes(req.headers.origin)
        ? req.headers.origin
        : "https://ontogod.xyz";

    const payload = {
      pricing: {
        amount: Math.round(Number(total) * 100),
        currency: "NGN",
      },
      customer: {
        email: customer.email,
        name: customer.name || "",
      },
      metadata: {
        ...(metadata || {}),
        items: metadata?.items ?? items ?? [],
      },
      success_url: `${origin}/?paid=1`,
      cancel_url: `${origin}/`,
    };

    const bachsRes = await fetch(apiUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await bachsRes.json().catch(() => ({}));

    if (!bachsRes.ok) {
      console.error("Bachs API error:", bachsRes.status, data);
      return res.status(bachsRes.status).json({
        error: data?.message || data?.error || "Failed to create Bachs checkout session",
      });
    }

    const session = data?.data || data;
    if (!session?.checkout_url) {
      console.error("Bachs response missing checkout_url:", data);
      return res.status(502).json({ error: "Bachs did not return a checkout URL" });
    }

    return res.status(200).json({ checkout_url: session.checkout_url });
  } catch (err) {
    console.error("create-bachs-checkout error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
}
