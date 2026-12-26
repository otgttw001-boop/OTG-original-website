const env = typeof process !== "undefined" && process.env ? process.env : {};

export const DEFAULT_SIZE_STOCK_MAP = {
  S: 3,
  M: 10,
  L: 7,
  XL: 2,
  XXL: 1,
};
export const DEFAULT_SIZE_STOCK = 5;

export const ORDER_CONFIG = {
  SUPABASE_URL: env.SUPABASE_URL || "https://mhfxqfmdfgdztoijkiev.supabase.co",
  SUPABASE_KEY:
    env.SUPABASE_KEY ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1oZnhxZm1kZmdkenRvaWpraWV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMyNjMwMTYsImV4cCI6MjA4ODgzOTAxNn0.Mrmtx2QrY0WvKTaB8smAeqWAe9AzvVmJ8B5Ld7KqqME",
  SHEET_URL:
    env.SHEET_URL ||
    "https://script.google.com/macros/s/AKfycby0znXUwCPww9Mxje4whT1BvTT-RcEFIkA57f-7RXKnxa_j9q-qMEvDRvxdFhvlebWSaA/exec",
  EMAILJS_SERVICE: env.EMAILJS_SERVICE || "service_3v7xlb2",
  EMAILJS_TEMPLATE: env.EMAILJS_TEMPLATE || "template_omjmm57",
  EMAILJS_KEY: env.EMAILJS_KEY || "BimCOxBdVetnTSGUl",
  EMAILJS_ACCESS_TOKEN: env.EMAILJS_ACCESS_TOKEN || "",
  MERCHANT_EMAIL: env.MERCHANT_EMAIL || "otgttw.001@gmail.com",
};

export async function orderExists(paymentRef) {
  if (!paymentRef) return false;
  try {
    const res = await fetch(
      `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/orders?payment_ref=eq.${encodeURIComponent(
        paymentRef
      )}&select=payment_ref&limit=1`,
      {
        headers: {
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        },
      }
    );
    if (!res.ok) return false;
    const rows = await res.json();
    return Array.isArray(rows) && rows.length > 0;
  } catch (e) {
    return false;
  }
}

export async function saveToSupabase(order) {
  try {
    const res = await fetch(`${ORDER_CONFIG.SUPABASE_URL}/rest/v1/orders`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ORDER_CONFIG.SUPABASE_KEY,
        Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify(order),
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

export async function saveToSheet(order) {
  try {
    await fetch(ORDER_CONFIG.SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        name: order.customer_name,
        email: order.customer_email,
        phone: order.customer_phone,
        address: order.customer_address,
        items: order.items_text,
        total: `₦${Number(order.total || 0).toLocaleString()}`,
        ref: order.payment_ref,
      }),
    });
    return true;
  } catch (e) {
    return false;
  }
}

async function sendEmailJs(templateParams) {
  try {
    const payload = {
      service_id: ORDER_CONFIG.EMAILJS_SERVICE,
      template_id: ORDER_CONFIG.EMAILJS_TEMPLATE,
      user_id: ORDER_CONFIG.EMAILJS_KEY,
      template_params: templateParams,
    };
    if (ORDER_CONFIG.EMAILJS_ACCESS_TOKEN) {
      payload.accessToken = ORDER_CONFIG.EMAILJS_ACCESS_TOKEN;
    }
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("EmailJS send failed:", res.status, errText);
    }
    return res.ok;
  } catch (e) {
    console.error("EmailJS error:", e);
    return false;
  }
}

export async function sendEmail(order) {
  return sendEmailJs({
    customer_name: order.customer_name,
    customer_email: order.customer_email,
    customer_phone: order.customer_phone,
    customer_address: order.customer_address,
    items: order.items_text,
    total: `₦${Number(order.total || 0).toLocaleString()}`,
    order_ref: order.payment_ref,
    to_email: ORDER_CONFIG.MERCHANT_EMAIL,
  });
}

export async function sendBuyerEmail(order) {
  return sendEmailJs({
    customer_name: order.customer_name,
    customer_email: order.customer_email,
    customer_phone: order.customer_phone,
    customer_address: order.customer_address,
    items: order.items_text,
    total: `₦${Number(order.total || 0).toLocaleString()}`,
    order_ref: order.payment_ref,
    to_email: order.customer_email,
  });
}

export async function processOrder(orderData) {
  await Promise.allSettled([
    saveToSupabase(orderData),
    saveToSheet(orderData),
    sendEmail(orderData),
    sendBuyerEmail(orderData),
  ]);
  return true;
}

export async function validateReferralCode(code) {
  if (!code) return null;
  try {
    const res = await fetch(
      `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/referral_codes?code=eq.${encodeURIComponent(
        code.toUpperCase()
      )}&select=*`,
      {
        headers: {
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        },
      }
    );
    const data = await res.json();
    return Array.isArray(data) && data.length > 0 ? data[0] : null;
  } catch (e) {
    return null;
  }
}

export async function applyReferralReward(code, orderTotal, buyerEmail, orderRef) {
  if (!code) return;
  try {
    const numericTotal = Number(orderTotal || 0);
    const referrerCredit = Math.round(numericTotal * 0.07);
    const buyerDiscount = Math.round(numericTotal * 0.05);

    await fetch(`${ORDER_CONFIG.SUPABASE_URL}/rest/v1/referral_uses`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ORDER_CONFIG.SUPABASE_KEY,
        Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        code: code.toUpperCase(),
        buyer_email: buyerEmail,
        order_ref: orderRef,
        order_total: numericTotal,
        buyer_discount: buyerDiscount,
        referrer_credit: referrerCredit,
      }),
    });

    const codeData = await validateReferralCode(code);
    if (!codeData) return;

    const existing = await fetch(
      `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/referral_credits?owner_email=eq.${encodeURIComponent(
        codeData.owner_email
      )}&select=*`,
      {
        headers: {
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        },
      }
    );
    const existingData = await existing.json();

    if (Array.isArray(existingData) && existingData.length > 0) {
      await fetch(
        `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/referral_credits?owner_email=eq.${encodeURIComponent(
          codeData.owner_email
        )}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            apikey: ORDER_CONFIG.SUPABASE_KEY,
            Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
            Prefer: "return=minimal",
          },
          body: JSON.stringify({
            credit: existingData[0].credit + referrerCredit,
            total_earned: existingData[0].total_earned + referrerCredit,
            updated_at: new Date().toISOString(),
          }),
        }
      );
    } else {
      await fetch(`${ORDER_CONFIG.SUPABASE_URL}/rest/v1/referral_credits`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          owner_email: codeData.owner_email,
          credit: referrerCredit,
          total_earned: referrerCredit,
        }),
      });
    }
  } catch (e) {
    console.error("Referral reward error:", e);
  }
}

export async function fetchStock(productId) {
  try {
    const res = await fetch(
      `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/inventory?product_id=eq.${encodeURIComponent(
        productId
      )}&select=size,stock`,
      {
        headers: {
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        },
      }
    );
    if (!res.ok) throw new Error("fetch failed");
    const rows = await res.json();
    if (!Array.isArray(rows) || !rows.length) return null;
    const stock = {};
    rows.forEach((r) => {
      stock[r.size] = r.stock;
    });
    return stock;
  } catch (e) {
    return null;
  }
}

export async function fetchAllInventory() {
  try {
    const res = await fetch(
      `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/inventory?select=product_id,size,stock`,
      {
        headers: {
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        },
      }
    );
    if (!res.ok) return {};
    const rows = await res.json();
    if (!Array.isArray(rows)) return {};
    const map = {};
    rows.forEach((r) => {
      if (!map[r.product_id]) map[r.product_id] = {};
      map[r.product_id][r.size] = Number(r.stock);
    });
    return map;
  } catch (e) {
    return {};
  }
}

export async function updateInventoryProduct(productId, sizeStockMap) {
  const entries = Object.entries(sizeStockMap || {});
  if (!productId || !entries.length) return false;
  try {
    const payload = entries.map(([size, stock]) => ({
      product_id: productId,
      size,
      stock: Math.max(0, Number(stock) || 0),
    }));
    const res = await fetch(`${ORDER_CONFIG.SUPABASE_URL}/rest/v1/inventory`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: ORDER_CONFIG.SUPABASE_KEY,
        Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch (e) {
    return false;
  }
}

export async function decrementStock(cartItems) {
  if (!Array.isArray(cartItems)) return;
  try {
    for (const item of cartItems) {
      const current = (await fetchStock(item.id)) || {};
      const fallback = DEFAULT_SIZE_STOCK_MAP[item.size] ?? DEFAULT_SIZE_STOCK;
      const newQty = Math.max(0, (current[item.size] ?? fallback) - item.qty);
      await fetch(`${ORDER_CONFIG.SUPABASE_URL}/rest/v1/inventory`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
          Prefer: "resolution=merge-duplicates",
        },
        body: JSON.stringify({
          product_id: item.id,
          size: item.size,
          stock: newQty,
        }),
      });
    }
  } catch (e) {
    console.error("Stock error:", e);
  }
}

export async function subscribeToNewsletter(rawEmail, source = "footer") {
  const email = String(rawEmail || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  const ref = `OTG-NL-${Date.now()}`;
  const [supaRes, sheetRes] = await Promise.allSettled([
    fetch(
      `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/newsletter_subscribers?on_conflict=email`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          email,
          source,
          subscribed_at: new Date().toISOString(),
        }),
      }
    ),
    fetch(ORDER_CONFIG.SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        type: "newsletter",
        name: "OTG Drop List Subscriber",
        email,
        phone: source,
        address: "Website Newsletter",
        items: "NEWSLETTER_DROP_LIST",
        total: "₦0",
        ref,
      }),
    }),
  ]);

  const supabaseOk = supaRes.status === "fulfilled" && supaRes.value.ok;
  const sheetOk = sheetRes.status === "fulfilled" && sheetRes.value.ok;
  return {
    ok: Boolean(supabaseOk || sheetOk),
    supabaseOk,
    sheetOk,
    email,
  };
}

export async function trackOrder(rawOrderRef, rawEmail) {
  const email = String(rawEmail || "").trim().toLowerCase();
  const orderRef = String(rawOrderRef || "").trim();

  if (!email && !orderRef) {
    return { ok: false, error: "Enter your order email or reference." };
  }
  if (!email || !email.includes("@")) {
    return { ok: false, error: "Enter the email address used at checkout." };
  }

  try {
    const query = [
      `customer_email=ilike.${encodeURIComponent(email)}`,
      "select=payment_ref,status,items_text,total,customer_address,created_at",
      "order=created_at.desc",
      "limit=10",
    ].join("&");

    const res = await fetch(`${ORDER_CONFIG.SUPABASE_URL}/rest/v1/orders?${query}`, {
      headers: {
        apikey: ORDER_CONFIG.SUPABASE_KEY,
        Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
      },
    });
    if (!res.ok) {
      return { ok: false, error: "Could not reach order records right now." };
    }

    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      return { ok: false, error: "No matching order found for that email." };
    }

    const match = orderRef
      ? rows.find(
          (r) =>
            String(r.payment_ref || "").toUpperCase() === orderRef.toUpperCase()
        )
      : rows[0];

    if (!match) {
      return {
        ok: false,
        error: "Order reference did not match that checkout email.",
      };
    }

    const zoneMatch = String(match.customer_address || "").split("—").pop() || "";
    return {
      ok: true,
      order: {
        payment_ref: match.payment_ref || "Confirmed Order",
        status: match.status || "confirmed",
        items_text: match.items_text || "",
        total: Number(match.total || 0),
        delivery_zone: zoneMatch.trim(),
        created_at: match.created_at || null,
      },
    };
  } catch (e) {
    return { ok: false, error: "Unable to look up order right now." };
  }
}

export async function requestSiteAccess(rawEmail, rawName = "", rawHandle = "") {
  const email = String(rawEmail || "").trim().toLowerCase();
  const name = String(rawName || "").trim() || "OTG Visitor";
  const handle = String(rawHandle || "").trim() || "Not provided";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }

  const ref = `OTG-GATE-${Date.now()}`;
  const [emailOk, sheetRes, supaRes] = await Promise.allSettled([
    sendEmailJs({
      customer_name: `${name} (Password Request)`,
      customer_email: email,
      customer_phone: handle,
      customer_address: "Site Password Gate (ontogod.xyz)",
      items: "REQUEST FOR SITE ACCESS PASSWORD",
      total: "PASSWORD REQUEST",
      order_ref: ref,
      to_email: ORDER_CONFIG.MERCHANT_EMAIL,
    }),
    fetch(ORDER_CONFIG.SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        type: "access_request",
        name,
        email,
        phone: handle,
        address: "Site Password Gate",
        items: "PASSWORD_ACCESS_REQUEST",
        total: "GATE",
        ref,
      }),
    }),
    fetch(
      `${ORDER_CONFIG.SUPABASE_URL}/rest/v1/newsletter_subscribers?on_conflict=email`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: ORDER_CONFIG.SUPABASE_KEY,
          Authorization: `Bearer ${ORDER_CONFIG.SUPABASE_KEY}`,
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          email,
          source: `password_gate:${handle}`,
          subscribed_at: new Date().toISOString(),
        }),
      }
    ),
  ]);

  const mailSent = emailOk.status === "fulfilled" && Boolean(emailOk.value);
  const sheetSaved = sheetRes.status === "fulfilled" && sheetRes.value.ok;
  const supaSaved = supaRes.status === "fulfilled" && supaRes.value.ok;

  return {
    ok: Boolean(mailSent || sheetSaved || supaSaved),
    mailSent,
    email,
  };
}
