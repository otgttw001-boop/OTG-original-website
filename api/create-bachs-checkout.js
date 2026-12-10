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

function sanitizeMetadata(metadata, items) {
  const src = metadata || {};
  const rawItems = Array.isArray(src.items)
    ? src.items
    : Array.isArray(items)
    ? items
    : [];

  const compactItems = rawItems.map((item) => ({
    id: item.id,
    name: item.name,
    price: item.price,
    size: item.size,
    color: item.color || "",
    qty: item.qty,
  }));

  const cleaned = {
    customer_name: String(src.customer_name || ""),
    customer_email: String(src.customer_email || ""),
    customer_phone: String(src.customer_phone || ""),
    customer_address: String(src.customer_address || ""),
    items: JSON.stringify(compactItems),
    items_text: String(src.items_text || ""),
    total: String(src.total ?? ""),
    referral_code: String(src.referral_code || ""),
    referral_status: String(src.referral_status || ""),
    note: String(src.note || ""),
  };

  return cleaned;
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

    const numericTotal = Number(total);
    if (!customer?.email || !Number.isFinite(numericTotal) || numericTotal <= 0) {
      return res.status(400).json({ error: "Invalid customer or order total" });
    }

    const apiUrl =
      process.env.BACHS_API_URL ||
      (secretKey.startsWith("sk_sandbox") || secretKey.startsWith("sk_test")
        ? "https://sandbox-api.bachs.io/v1/checkout-sessions"
        : "https://api.bachs.io/v1/checkout-sessions");

    const origin =
      req.headers.origin &&
      req.headers.origin.startsWith("https://") &&
      (ALLOWED_ORIGINS.includes(req.headers.origin) ||
        req.headers.origin.endsWith(".vercel.app"))
        ? req.headers.origin
        : "https://ontogod.xyz";

    const payload = {
      pricing: {
        amount: numericTotal.toFixed(2),
        currency: "NGN",
      },
      customer: {
        email: customer.email,
        ...(customer.name ? { name: customer.name } : {}),
      },
      metadata: sanitizeMetadata(metadata, items),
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
        error:
          data?.detail ||
          data?.message ||
          data?.error ||
          "Failed to create Bachs checkout session",
        details: data?.errors || null,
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
