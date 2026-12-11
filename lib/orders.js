const env = typeof process !== "undefined" && process.env ? process.env : {};

export const DEFAULT_SIZE_STOCK = 5; // 5 per size × 4 sizes = 20 pieces per product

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

export async function decrementStock(cartItems) {
  if (!Array.isArray(cartItems)) return;
  try {
    for (const item of cartItems) {
      const current = (await fetchStock(item.id)) || {};
      const newQty = Math.max(
        0,
        (current[item.size] ?? DEFAULT_SIZE_STOCK) - item.qty
      );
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
