import crypto from "crypto";
import {
  orderExists,
  processOrder,
  decrementStock,
  applyReferralReward,
} from "../lib/orders.js";

export const config = {
  api: {
    bodyParser: false,
  },
};

function readRawBody(req) {
  if (req.readableEnded && typeof req.body === "string") {
    return Promise.resolve(req.body);
  }
  if (req.readableEnded && Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body.toString("utf8"));
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function verifyBachsSignature(signatureHeader, rawBody, signingSecret) {
  const parts = signatureHeader.split(",").map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith("t="));
  if (!timestampPart) return false;

  const timestamp = parseInt(timestampPart.slice(2), 10);
  if (Number.isNaN(timestamp)) return false;

  const expectedSig = crypto
    .createHmac("sha256", signingSecret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  const expectedBuf = Buffer.from(expectedSig, "hex");

  const v1Signatures = parts
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3).trim())
    .filter(Boolean);

  if (v1Signatures.length === 0) return false;

  return v1Signatures.some((sig) => {
    const sigBuf = Buffer.from(sig, "hex");
    return (
      sigBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(sigBuf, expectedBuf)
    );
  });
}

export default async function handler(req, res) {
  if (req.method === "GET") {
    return res.status(200).json({ ok: true, status: "active" });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  let rawBody;
  try {
    rawBody = await readRawBody(req);
  } catch (err) {
    console.error("Failed to read webhook body:", err);
    return res.status(400).json({ error: "Unable to read request body" });
  }

  const signatureV2 = req.headers["x-bachs-signature-v2"];
  const signingSecret = process.env.BACHS_WEBHOOK_SECRET;

  if (!signatureV2 || typeof signatureV2 !== "string" || !signingSecret) {
    return res.status(400).json({ error: "Missing signature or secret" });
  }

  if (!verifyBachsSignature(signatureV2, rawBody, signingSecret)) {
    return res.status(401).json({ error: "Invalid signature" });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch (err) {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }

  if (
    event.type === "checkout.completed" ||
    event.type === "collection.succeeded"
  ) {
    if (
      event.type === "checkout.completed" &&
      event.data?.payment_status === "no_payment_required"
    ) {
      return res.status(200).json({ received: true });
    }

    const metadata =
      event.data?.metadata || event.data?.object?.metadata || event.metadata;

    if (metadata && metadata.customer_email) {
      let items = metadata.items;
      if (typeof items === "string") {
        try {
          items = JSON.parse(items);
        } catch {
          items = [];
        }
      }

      const paymentRef =
        event.data?.reference ||
        event.data?.checkout_id ||
        event.data?.charge?.id ||
        event.data?.charge_id ||
        event.data?.id ||
        event.id ||
        metadata.payment_ref ||
        `BACHS-${Date.now()}`;

      if (await orderExists(paymentRef)) {
        return res.status(200).json({ received: true, duplicate: true });
      }

      const orderData = {
        customer_name: metadata.customer_name || "",
        customer_email: metadata.customer_email || "",
        customer_phone: metadata.customer_phone || "",
        customer_address: metadata.customer_address || "",
        items: Array.isArray(items) ? items : [],
        items_text: metadata.items_text || "",
        total: Number(metadata.total || 0),
        payment_ref: paymentRef,
        status: "paid",
        referral_code: metadata.referral_code || "",
        referral_status: metadata.referral_status || null,
        note: metadata.note || "",
      };

      await processOrder(orderData);
      if (orderData.items.length > 0) {
        await decrementStock(orderData.items);
      }
      if (orderData.referral_code && orderData.referral_status === "valid") {
        await applyReferralReward(
          orderData.referral_code,
          orderData.total,
          orderData.customer_email,
          orderData.payment_ref
        );
      }

      console.log("Order fulfilled via Bachs webhook:", orderData.customer_email);
    }
  }

  return res.status(200).json({ received: true });
}
