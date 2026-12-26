import React, { useState, useEffect, useRef } from 'react';
import {
  saveToSupabase,
  saveToSheet,
  sendEmail,
  sendBuyerEmail,
  processOrder,
  decrementStock,
  applyReferralReward,
  validateReferralCode,
  fetchStock,
  fetchAllInventory,
  updateInventoryProduct,
  subscribeToNewsletter,
  trackOrder,
  requestSiteAccess,
  DEFAULT_SIZE_STOCK_MAP,
} from '../lib/orders.js';

// ── CONFIG ────────────────────────────────────────────────────────────────────
const CONFIG = {
  SUPABASE_URL: "https://mhfxqfmdfgdztoijkiev.supabase.co",
  SUPABASE_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1oZnhxZm1kZmdkenRvaWpraWV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzMyNjMwMTYsImV4cCI6MjA4ODgzOTAxNn0.Mrmtx2QrY0WvKTaB8smAeqWAe9AzvVmJ8B5Ld7KqqME",
  SHEET_URL: "https://script.google.com/macros/s/AKfycby0znXUwCPww9Mxje4whT1BvTT-RcEFIkA57f-7RXKnxa_j9q-qMEvDRvxdFhvlebWSaA/exec",
  EMAILJS_SERVICE: "service_3v7xlb2",
  EMAILJS_TEMPLATE: "template_omjmm57",
  EMAILJS_KEY: "BimCOxBdVetnTSGUl",
  CREATORS_PASSWORD: "OTG2025",
  BACHS_CREATE_CHECKOUT_URL: "/api/create-bachs-checkout",
};

const IMG = "https://f76d931c-ab95-49f5-94bf-257350810ce.vercel.app/images/uploads";
const fmt = (n) => `₦${Number(n).toLocaleString()}`;

// ── CREATORS / INFLUENCER HELPERS ─────────────────────────────────────────────

async function fetchInfluencerData(code) {
  try {
    const [codeRes, creditRes] = await Promise.all([
      fetch(`${CONFIG.SUPABASE_URL}/rest/v1/referral_codes?code=eq.${code.toUpperCase()}&select=*`, { headers: { "apikey": CONFIG.SUPABASE_KEY, "Authorization": `Bearer ${CONFIG.SUPABASE_KEY}` } }),
      fetch(`${CONFIG.SUPABASE_URL}/rest/v1/referral_credits?select=*`, { headers: { "apikey": CONFIG.SUPABASE_KEY, "Authorization": `Bearer ${CONFIG.SUPABASE_KEY}` } }),
    ]);
    const codeData = await codeRes.json();
    const creditData = await creditRes.json();
    if (!codeData.length) return null;
    const profile = codeData[0];
    const credit = creditData.find(c => c.owner_email === profile.owner_email) || null;
    const usesRes = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/referral_uses?code=eq.${code.toUpperCase()}&select=*&order=used_at.desc&limit=10`, { headers: { "apikey": CONFIG.SUPABASE_KEY, "Authorization": `Bearer ${CONFIG.SUPABASE_KEY}` } });
    const uses = await usesRes.json();
    return { profile, credit, uses };
  } catch(e) { return null; }
}

async function submitWithdrawalRequest(email, code, amount, method, details) {
  try {
    const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/withdrawal_requests`, {
      method: "POST", headers: { "Content-Type": "application/json", "apikey": CONFIG.SUPABASE_KEY, "Authorization": `Bearer ${CONFIG.SUPABASE_KEY}`, "Prefer": "return=minimal" },
      body: JSON.stringify({ owner_email: email, code: code.toUpperCase(), amount, method, payment_details: details, status: "pending", created_at: new Date().toISOString() }),
    });
    return res.ok;
  } catch(e) { return false; }
}

async function submitRedemptionRequest(email, code, amount, productNote) {
  try {
    const res = await fetch(`${CONFIG.SUPABASE_URL}/rest/v1/withdrawal_requests`, {
      method: "POST", headers: { "Content-Type": "application/json", "apikey": CONFIG.SUPABASE_KEY, "Authorization": `Bearer ${CONFIG.SUPABASE_KEY}`, "Prefer": "return=minimal" },
      body: JSON.stringify({ owner_email: email, code: code.toUpperCase(), amount, method: "product_redemption", payment_details: productNote, status: "pending", created_at: new Date().toISOString() }),
    });
    return res.ok;
  } catch(e) { return false; }
}

// ── PRODUCTS ──────────────────────────────────────────────────────────────────
export const PRODUCTS = [
  {
    id: "otg-liberty-jersey",
    name: "OTG Liberty Jersey",
    price: 33528,
    category: "jerseys",
    tag: "DROP 01",
    image: "/products-ready/otg-liberty-jersey-black-green-front.jpg",
    backImage: "/products-ready/otg-liberty-jersey-black-green-back.jpg",
    colorImages: {
      "Black / Green": "/products-ready/otg-liberty-jersey-black-green-front.jpg",
      "Pink / White": "/products-ready/otg-liberty-jersey-pink-front.jpg",
      "Red / Grey": "/products-ready/otg-liberty-jersey-red-front.jpg",
      "Purple / Orange": "/products-ready/otg-liberty-jersey-purple-front.jpg",
      "Gold / Green": "/products-ready/otg-liberty-jersey-gold-front.jpg",
      "Navy / Sand": "/products-ready/otg-liberty-jersey-navy-front.jpg",
    },
    backImages: {
      "Black / Green": "/products-ready/otg-liberty-jersey-black-green-back.jpg",
      "Pink / White": "/products-ready/otg-liberty-jersey-pink-back.jpg",
      "Red / Grey": "/products-ready/otg-liberty-jersey-red-back.jpg",
      "Purple / Orange": "/products-ready/otg-liberty-jersey-purple-back.jpg",
      "Gold / Green": "/products-ready/otg-liberty-jersey-gold-back.jpg",
      "Navy / Sand": "/products-ready/otg-liberty-jersey-navy-back.jpg",
    },
    images: [
      "/products-ready/otg-liberty-jersey-black-green-front.jpg",
      "/products-ready/otg-liberty-jersey-pink-front.jpg",
      "/products-ready/otg-liberty-jersey-red-front.jpg",
      "/products-ready/otg-liberty-jersey-purple-front.jpg",
      "/products-ready/otg-liberty-jersey-gold-front.jpg",
      "/products-ready/otg-liberty-jersey-navy-front.jpg",
    ],
    description: "Heavyweight engineered mesh football jersey featuring the OTG Liberty front artwork, crest, contrast collar & piping, and 001 OnToGod back print.",
    sizes: ["S", "M", "L", "XL", "XXL"],
    soldOut: false,
    colors: ["Black / Green", "Pink / White", "Red / Grey", "Purple / Orange", "Gold / Green", "Navy / Sand"]
  },
  {
    id: "otg-nocturne",
    name: "OTG Nocturne",
    price: 20000,
    category: "tees",
    tag: "NEW",
    image: "/products-ready/otg-nocturne-black-front.jpg",
    backImage: "/products-ready/otg-nocturne-black-back.jpg",
    colorImages: {
      "Black": "/products-ready/otg-nocturne-black-front.jpg",
      "White": "/products-ready/otg-nocturne-white-front.jpg",
    },
    backImages: {
      "Black": "/products-ready/otg-nocturne-black-back.jpg",
      "White": "/products-ready/otg-nocturne-white-back.jpg",
    },
    images: [
      "/products-ready/otg-nocturne-black-front.jpg",
      "/products-ready/otg-nocturne-white-front.jpg",
    ],
    description: "Heavyweight combed cotton tee featuring the signature OTG Nocturne chest emblem and OnToGod back graphic.",
    sizes: ["S", "M", "L", "XL", "XXL"],
    soldOut: false,
    colors: ["Black", "White"]
  },
  {
    id: "otg-plain-tee",
    name: "OTG Plain Tee",
    price: 15000,
    category: "tees",
    tag: "ESSENTIAL",
    image: "/products-ready/otg-plain-tee-black-front.jpg",
    backImage: "/products-ready/otg-plain-tee-black-back.jpg",
    colorImages: {
      "Black": "/products-ready/otg-plain-tee-black-front.jpg",
      "White": "/products-ready/otg-plain-tee-white-front.jpg",
      "Sky Blue": "/products-ready/otg-plain-tee-sky-blue-front.jpg",
      "Green": "/products-ready/otg-plain-tee-green-front.jpg",
      "Yellow": "/products-ready/otg-plain-tee-yellow-front.jpg",
      "Red": "/products-ready/otg-plain-tee-red-front.jpg",
      "Pink": "/products-ready/otg-plain-tee-pink-front.jpg",
      "Purple": "/products-ready/otg-plain-tee-purple-front.jpg",
    },
    backImages: {
      "Black": "/products-ready/otg-plain-tee-black-back.jpg",
      "White": "/products-ready/otg-plain-tee-white-back.jpg",
      "Sky Blue": "/products-ready/otg-plain-tee-sky-blue-back.jpg",
      "Green": "/products-ready/otg-plain-tee-green-back.jpg",
      "Yellow": "/products-ready/otg-plain-tee-yellow-back.jpg",
      "Red": "/products-ready/otg-plain-tee-red-back.jpg",
      "Pink": "/products-ready/otg-plain-tee-pink-back.jpg",
      "Purple": "/products-ready/otg-plain-tee-purple-back.jpg",
    },
    images: [
      "/products-ready/otg-plain-tee-black-front.jpg",
      "/products-ready/otg-plain-tee-white-front.jpg",
      "/products-ready/otg-plain-tee-sky-blue-front.jpg",
      "/products-ready/otg-plain-tee-green-front.jpg",
      "/products-ready/otg-plain-tee-yellow-front.jpg",
      "/products-ready/otg-plain-tee-red-front.jpg",
      "/products-ready/otg-plain-tee-pink-front.jpg",
      "/products-ready/otg-plain-tee-purple-front.jpg",
    ],
    description: "Essential heavyweight combed cotton tee with tonal O.T.G collar detail across 8 signature colourways.",
    sizes: ["S", "M", "L", "XL", "XXL"],
    soldOut: false,
    colors: ["Black", "White", "Sky Blue", "Green", "Yellow", "Red", "Pink", "Purple"]
  }
];

const DEFAULT_STOCK = {};
PRODUCTS.forEach(p => {
  DEFAULT_STOCK[p.id] = {};
  (p.sizes || ["S","M","L","XL","XXL"]).forEach(s => {
    DEFAULT_STOCK[p.id][s] = DEFAULT_SIZE_STOCK_MAP[s] ?? 0;
  });
});

function getProductStockSummary(product, stockMap) {
  const sizes = product.sizes || ["S","M","L","XL","XXL"];
  const live = stockMap?.[product.id] || {};
  const perSize = {};
  let total = 0;
  sizes.forEach(s => {
    const qty = product.soldOut ? 0 : Math.max(0, Number(live[s] ?? DEFAULT_SIZE_STOCK_MAP[s] ?? 0));
    perSize[s] = qty;
    total += qty;
  });
  return { perSize, total, isSoldOut: Boolean(product.soldOut) || total === 0 };
}

// ── LOOKBOOK MANIFEST (Swap image paths here as new Lagos on-body photos are shot) ──
const LOOKBOOK_SHOOT = [
  {
    slot: "hero-editorial",
    productId: "otg-liberty-jersey",
    color: "Black / Green",
    image: "/hero-poster.jpg",
    eyebrow: "LAGOS EDITORIAL · DROP 01",
    title: "OTG LIBERTY JERSEY",
    cta: "Shop Now →",
    featured: true,
  },
  {
    slot: "liberty-pink",
    productId: "otg-liberty-jersey",
    color: "Pink / White",
    image: "/products-ready/otg-liberty-jersey-pink-front.jpg",
    eyebrow: "6 COLOURWAYS · ₦33,528",
    title: "LIBERTY JERSEY — PINK / WHITE",
  },
  {
    slot: "nocturne-black",
    productId: "otg-nocturne",
    color: "Black",
    image: "/products-ready/otg-nocturne-black-back.jpg",
    eyebrow: "BLACK & WHITE · ₦20,000",
    title: "OTG NOCTURNE TEE",
  },
  {
    slot: "plain-tee-purple",
    productId: "otg-plain-tee",
    color: "Purple",
    image: "/products-ready/otg-plain-tee-purple-front.jpg",
    eyebrow: "8 COLOURWAYS · ₦15,000",
    title: "OTG PLAIN TEE",
  },
];

// ── DELIVERY ZONES ────────────────────────────────────────────────────────────
const DELIVERY_ZONES = [
  { name: "Central Lagos", price: 2500 },
  { name: "Lagos Mainland (Yaba / Ebute-Metta)", price: 3000 },
  { name: "Mushin", price: 3000 },
  { name: "Shomolu (Bariga / Gbagada)", price: 3500 },
  { name: "Kosofe (Ketu / Ojota / Alapere)", price: 4000 },
  { name: "Oshodi-Isolo (Oshodi / Isolo / Ejigbo)", price: 3500 },
  { name: "Ajeromi-Ifelodun (Ajegunle / Olodi)", price: 4000 },
  { name: "Apapa", price: 4500 },
  { name: "Ikeja (Allen / Maryland / GRA)", price: 4500 },
  { name: "Agege (Dopemu / Orile Agege)", price: 4500 },
  { name: "Ifako-Ijaye (Ifako / Ogba / Abule-Egba)", price: 5000 },
  { name: "Amuwo-Odofin (Festac / Satellite Town)", price: 4500 },
  { name: "Alimosho (Ikotun / Iyana-Ipaja / Egbeda)", price: 6000 },
  { name: "Ojo (Ojo / Okokomaiko / Iba)", price: 6500 },
  { name: "Lagos Island (CMS / Broad Street / Balogun)", price: 5000 },
  { name: "Eti-Osa (Victoria Island / Ikoyi / Lekki Ph1)", price: 6000 },
  { name: "Ibeju-Lekki (Ajah / Sangotedo / Abraham Adesanya)", price: 8000 },
  { name: "Ikorodu", price: 8500 },
  { name: "Badagry", price: 9500 },
  { name: "Epe", price: 10000 },
  { name: "Outside Lagos (nationwide)", price: 11000 },
];

// ── SIZE CHART ────────────────────────────────────────────────────────────────
const SIZE_CHART = {
  unisex: [
    { size: "S",   chest: "36–38", length: "27", shoulder: "17.5" },
    { size: "M",   chest: "39–41", length: "28", shoulder: "18.5" },
    { size: "L",   chest: "42–44", length: "29", shoulder: "19.5" },
    { size: "XL",  chest: "45–47", length: "30", shoulder: "20.5" },
    { size: "XXL", chest: "48–50", length: "31", shoulder: "21.5" },
  ],
  girls: [
    { size: "XS", chest: "30–32", length: "22", shoulder: "14" },
    { size: "S",  chest: "33–35", length: "23", shoulder: "14.5" },
    { size: "M",  chest: "36–38", length: "24", shoulder: "15" },
    { size: "L",  chest: "39–41", length: "25", shoulder: "15.5" },
    { size: "XL", chest: "42–44", length: "26", shoulder: "16" },
  ],
};

// ── GLOBAL CSS ────────────────────────────────────────────────────────────────
const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Boogaloo&family=Nunito:wght@400;600;700;900&family=Space+Mono:wght@400;700&display=swap');
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --black: #000000;
    --green: #1a6b3a;
    --green-bright: #25a25a;
    --acid: #5eff15;
    --crimson: #f70000;
    --green-dim: #0c2c18;
    --white: #f5f5f5;
    --pure-white: #ffffff;
    --grey: #0c0c0c;
    --grey2: #161616;
    --grey3: #262626;
    --gold: #c8a84b;
    --text-muted: #888888;
  }

  html { scroll-behavior: smooth; }
  body { background: var(--black); color: var(--white); font-family: 'Nunito', sans-serif; overflow-x: hidden; }

  /* ── TOP UTILITY + NAV (StreetSouk × SnugWrld) ── */
  .site-header { position: fixed; top: 0; left: 0; right: 0; z-index: 1000; background: var(--black); border-bottom: 1px solid var(--grey3); }
  .utility-bar {
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 2rem; height: 28px; background: #050505; border-bottom: 1px solid #181818;
    font-family: 'Space Mono', monospace; font-size: 0.54rem; letter-spacing: 0.18em; text-transform: uppercase;
    color: var(--text-muted);
  }
  .utility-loc { color: var(--acid); display: inline-flex; align-items: center; gap: 0.4rem; cursor: pointer; }
  .nav {
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 2rem; height: 58px; background: var(--black); position: relative;
  }
  .nav-links { display: flex; gap: 1.5rem; align-items: center; }
  .nav-link {
    font-family: 'Space Mono', monospace; font-size: 0.6rem; letter-spacing: 0.16em;
    text-transform: uppercase; color: var(--acid); cursor: pointer;
    transition: color 0.2s, opacity 0.2s; background: none; border: none; padding: 0; opacity: 0.82;
  }
  .nav-link:hover, .nav-link.active { color: var(--pure-white); opacity: 1; }
  .nav-logo {
    font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.45rem; letter-spacing: 0.08em;
    color: var(--pure-white); cursor: pointer; position: absolute; left: 50%; transform: translateX(-50%);
    display: flex; align-items: center; gap: 0.45rem; white-space: nowrap;
  }
  .nav-logo-img { height: 28px; width: auto; display: block; object-fit: contain; }
  .nav-logo span { color: var(--acid); }
  .nav-right { display: flex; align-items: center; gap: 1rem; }
  .nav-currency {
    font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.12em;
    color: var(--pure-white); border: 1px solid #333; padding: 0.35rem 0.65rem;
  }
  .cart-btn {
    font-family: 'Space Mono', monospace; font-size: 0.6rem; letter-spacing: 0.16em;
    background: var(--acid); border: 1px solid var(--acid); color: var(--black); font-weight: 700;
    padding: 0.45rem 1.05rem; cursor: pointer; transition: all 0.2s; text-transform: uppercase;
  }
  .cart-btn:hover { background: var(--pure-white); border-color: var(--pure-white); }
  .hamburger { display: none; flex-direction: column; gap: 5px; cursor: pointer; background: none; border: none; padding: 0.3rem; }
  .hamburger span { display: block; width: 22px; height: 2px; background: var(--acid); transition: all 0.3s; }

  /* ── HERO (StreetSouk Editorial Lockup) ── */
  .hero {
    position: relative; height: calc(100vh - 86px); min-height: 580px; margin-top: 86px;
    display: flex; align-items: flex-end; justify-content: flex-start;
    overflow: hidden; background: var(--black);
  }
  .hero-video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0; }
  .hero-overlay {
    position: absolute; inset: 0; z-index: 1;
    background: linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.45) 45%, rgba(0,0,0,0.35) 100%);
  }
  .hero-content { position: relative; z-index: 2; padding: 3.5rem 2.5rem; max-width: 820px; text-align: left; }
  .hero-eyebrow {
    font-family: 'Space Mono', monospace; font-size: 0.62rem; letter-spacing: 0.32em;
    color: var(--pure-white); text-transform: uppercase; margin-bottom: 1rem;
  }
  .hero-title {
    font-family: 'Syne', sans-serif; font-weight: 800; font-size: clamp(3.4rem, 10vw, 7.5rem);
    line-height: 0.88; letter-spacing: -0.02em; margin-bottom: 1.1rem; color: var(--acid);
    text-transform: uppercase;
  }
  .hero-sub {
    font-family: 'Nunito', sans-serif; font-size: clamp(0.95rem, 1.8vw, 1.15rem);
    color: rgba(255,255,255,0.86); margin-bottom: 2rem; max-width: 520px; line-height: 1.5;
  }
  .hero-btns { display: flex; gap: 0.9rem; justify-content: flex-start; flex-wrap: wrap; }
  .hero-vert {
    position: absolute; right: 1.4rem; bottom: 3rem; z-index: 2;
    writing-mode: vertical-rl; transform: rotate(180deg);
    font-family: 'Space Mono', monospace; font-size: 0.56rem; letter-spacing: 0.32em;
    color: rgba(255,255,255,0.72); text-transform: uppercase;
  }

  /* ── MARQUEE TICKER (SnugWrld) ── */
  .marquee-bar {
    background: var(--acid); color: var(--black); overflow: hidden; white-space: nowrap;
    border-top: 1px solid var(--black); border-bottom: 1px solid var(--black); padding: 0.65rem 0;
  }
  .marquee-track {
    display: inline-flex; gap: 2.5rem; animation: otg-marquee 26s linear infinite;
    font-family: 'Space Mono', monospace; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase;
  }
  @keyframes otg-marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }

  /* ── BUTTONS ── */
  .btn {
    font-family: 'Space Mono', monospace; font-size: 0.62rem; letter-spacing: 0.18em; font-weight: 700;
    text-transform: uppercase; padding: 0.95rem 1.8rem; cursor: pointer; border: 1px solid transparent;
    transition: all 0.2s; display: inline-flex; align-items: center; gap: 0.5rem; text-decoration: none;
  }
  .btn-acid { background: var(--acid); color: var(--black); border-color: var(--acid); }
  .btn-acid:hover { background: var(--pure-white); border-color: var(--pure-white); }
  .btn-green { background: var(--green); color: var(--pure-white); border-color: var(--green); }
  .btn-green:hover { background: var(--green-bright); border-color: var(--green-bright); }
  .btn-outline { background: transparent; color: var(--pure-white); border: 1px solid rgba(255,255,255,0.55); }
  .btn-outline:hover { border-color: var(--pure-white); background: rgba(255,255,255,0.08); }
  .btn-pill-dark {
    background: transparent; color: var(--black); border: 1px solid var(--black); border-radius: 9999px;
    padding: 0.85rem 2.2rem; font-family: 'Space Mono', monospace; font-size: 0.62rem; letter-spacing: 0.18em;
    font-weight: 700; text-transform: uppercase; cursor: pointer; transition: all 0.2s;
  }
  .btn-pill-dark:hover { background: var(--black); color: var(--pure-white); }

  /* ── SECTIONS ── */
  .section { padding: 4.5rem 2rem; max-width: 1400px; margin: 0 auto; }
  .section-eyebrow {
    font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.35em;
    color: var(--acid); text-transform: uppercase; margin-bottom: 0.7rem;
  }
  .section-title {
    font-family: 'Syne', sans-serif; font-weight: 800; font-size: clamp(2rem, 5vw, 3.6rem);
    line-height: 0.95; letter-spacing: -0.02em; margin-bottom: 1rem; text-transform: uppercase;
  }
  .section-divider { width: 56px; height: 3px; background: var(--acid); margin-bottom: 2.2rem; }

  /* ── WHITE GALLERY SECTION (SnugWrld Wardrobe) ── */
  .wardrobe-band { background: var(--pure-white); color: var(--black); padding: 4.5rem 2rem; }
  .wardrobe-inner { max-width: 1400px; margin: 0 auto; }
  .wardrobe-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; margin-bottom: 2rem; flex-wrap: wrap; }
  .wardrobe-eyebrow { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.3em; color: #555; text-transform: uppercase; margin-bottom: 0.45rem; }
  .wardrobe-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: clamp(1.8rem, 4vw, 3rem); text-transform: uppercase; color: var(--black); line-height: 1; }
  .wardrobe-link {
    font-family: 'Space Mono', monospace; font-size: 0.62rem; letter-spacing: 0.2em; text-transform: uppercase;
    color: var(--black); background: none; border: none; border-bottom: 1px solid var(--black); padding-bottom: 0.2rem; cursor: pointer;
  }
  .wardrobe-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
  .snug-card { background: var(--pure-white); cursor: pointer; display: flex; flex-direction: column; }
  .snug-img-box {
    position: relative; aspect-ratio: 1/1; background: #f5f5f5; overflow: hidden;
    display: flex; align-items: center; justify-content: center; border: 1px solid #ececec;
  }
  .snug-img-box img, .rail-media img, .dark-card-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .flip-img-front { position: relative; z-index: 1; transition: opacity 0.28s ease, transform 0.35s ease; }
  .flip-img-back {
    position: absolute; inset: 0; z-index: 2; opacity: 0;
    transition: opacity 0.28s ease, transform 0.35s ease; pointer-events: none;
  }
  .snug-card:hover .flip-img-back,
  .rail-item:hover .flip-img-back,
  .dark-card:hover .flip-img-back { opacity: 1; transform: scale(1.03); }
  .snug-card:hover .flip-img-front,
  .rail-item:hover .flip-img-front,
  .dark-card:hover .flip-img-front { opacity: 0; transform: scale(1.03); }
  .snug-badge {
    position: absolute; top: 0.7rem; right: 0.7rem; z-index: 4; background: var(--crimson); color: var(--pure-white);
    font-family: 'Space Mono', monospace; font-size: 0.52rem; font-weight: 700; letter-spacing: 0.16em;
    padding: 0.28rem 0.55rem; text-transform: uppercase;
  }
  .snug-badge-acid { left: 0.7rem; right: auto; background: var(--acid); color: var(--black); border: 1px solid var(--black); }
  .snug-quick-btn {
    position: absolute; bottom: 0.75rem; right: 0.75rem; z-index: 4; width: 38px; height: 38px; border-radius: 50%;
    background: var(--crimson); color: var(--pure-white); border: none; font-size: 1rem; cursor: pointer;
    display: flex; align-items: center; justify-content: center; opacity: 0; transform: translateY(6px); transition: all 0.2s;
  }
  .snug-card:hover .snug-quick-btn { opacity: 1; transform: translateY(0); }
  .snug-info { padding: 0.85rem 0.15rem 0.4rem; }
  .snug-name { font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.92rem; text-transform: uppercase; color: var(--black); margin-bottom: 0.25rem; }
  .snug-price { font-family: 'Space Mono', monospace; font-size: 0.78rem; color: #111; font-weight: 700; margin-bottom: 0.25rem; }
  .snug-stock { font-family: 'Space Mono', monospace; font-size: 0.56rem; color: #15803d; letter-spacing: 0.08em; text-transform: uppercase; }
  .snug-swatches { display: flex; gap: 0.35rem; flex-wrap: wrap; margin-top: 0.55rem; }
  .snug-swatch {
    width: 28px; height: 28px; border: 1px solid #d4d4d4; padding: 0; background: #fff; cursor: pointer; overflow: hidden;
  }
  .snug-swatch.active { border: 2px solid var(--black); }
  .snug-swatch img { width: 100%; height: 100%; object-fit: cover; display: block; }

  /* ── SELECT A PIECE RAIL (SnugWrld) ── */
  .rail-band { background: var(--pure-white); border-top: 1px solid #e5e5e5; padding: 2.5rem 0 4rem; }
  .rail-scroll {
    display: flex; gap: 1rem; overflow-x: auto; padding: 0 2rem 1rem; scrollbar-width: thin;
  }
  .rail-item {
    flex: 0 0 240px; cursor: pointer; border: 1px solid #eaeaea; background: #f8f8f8; transition: border-color 0.2s;
  }
  .rail-item:hover { border-color: var(--black); }
  .rail-media { position: relative; aspect-ratio: 1/1; overflow: hidden; background: #f5f5f5; }
  .rail-item-meta { padding: 0.7rem; background: var(--pure-white); }
  .rail-item-title { font-family: 'Space Mono', monospace; font-size: 0.62rem; font-weight: 700; color: var(--black); text-transform: uppercase; }
  .rail-item-sub { font-family: 'Space Mono', monospace; font-size: 0.56rem; color: #666; margin-top: 0.2rem; }
  .rail-cta-wrap { text-align: center; margin-top: 2rem; }
  .rail-label { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.35em; color: #777; text-transform: uppercase; margin-bottom: 1rem; }

  /* ── THE SHOOT LOOKBOOK (StreetSouk) ── */
  .shoot-band { background: var(--black); padding: 4.5rem 2rem; max-width: 1400px; margin: 0 auto; }
  .shoot-grid { display: grid; grid-template-columns: 1.25fr 1fr; gap: 1rem; }
  .shoot-frame { border: 1px solid var(--acid); overflow: hidden; position: relative; background: #0a0a0a; cursor: pointer; }
  .shoot-frame img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.45s ease; }
  .shoot-frame:hover img { transform: scale(1.03); }
  .shoot-caption {
    position: absolute; bottom: 0; left: 0; right: 0; padding: 1.2rem;
    background: linear-gradient(to top, rgba(0,0,0,0.9), transparent);
    display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem;
  }
  .shoot-stack { display: grid; grid-template-rows: 1fr 1fr; gap: 1rem; }

  /* ── CAMPAIGN FILM SECTIONS (9:16 Drop Films) ── */
  .film-band-dark { background: #050505; color: var(--pure-white); padding: 4.8rem 2rem; border-top: 1px solid #1a1a1a; border-bottom: 1px solid #1a1a1a; }
  .film-band-white { background: var(--pure-white); color: var(--black); padding: 4.8rem 2rem; border-top: 1px solid #e5e5e5; }
  .film-inner { max-width: 1340px; margin: 0 auto; display: grid; grid-template-columns: minmax(280px, 410px) 1fr; gap: 3.2rem; align-items: center; }
  .film-inner.reversed { grid-template-columns: 1fr minmax(280px, 410px); }
  .film-stage {
    position: relative; aspect-ratio: 9/16; width: 100%; max-width: 410px; margin: 0 auto;
    overflow: hidden; background: #080808;
  }
  .film-band-dark .film-stage { border: 1px solid var(--acid); box-shadow: 0 24px 60px rgba(94,255,21,0.12); }
  .film-band-white .film-stage { border: 2px solid var(--black); box-shadow: 0 24px 60px rgba(0,0,0,0.14); }
  .film-video { width: 100%; height: 100%; object-fit: cover; display: block; cursor: pointer; }
  .film-tag {
    position: absolute; top: 0.9rem; left: 0.9rem; z-index: 3;
    background: var(--acid); color: var(--black); border: 1px solid var(--black);
    font-family: 'Space Mono', monospace; font-size: 0.54rem; font-weight: 700;
    letter-spacing: 0.16em; padding: 0.3rem 0.6rem; text-transform: uppercase; pointer-events: none;
  }
  .film-audio-btn {
    position: absolute; bottom: 0.9rem; right: 0.9rem; z-index: 3;
    background: rgba(0,0,0,0.82); color: var(--acid); border: 1px solid var(--acid);
    font-family: 'Space Mono', monospace; font-size: 0.55rem; font-weight: 700;
    letter-spacing: 0.14em; padding: 0.45rem 0.85rem; text-transform: uppercase; cursor: pointer;
    transition: all 0.2s;
  }
  .film-audio-btn:hover { background: var(--acid); color: var(--black); }
  .film-spec-list { display: flex; gap: 0.7rem; flex-wrap: wrap; margin: 1.5rem 0 1.8rem; }
  .film-spec-chip {
    font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.12em;
    padding: 0.42rem 0.8rem; text-transform: uppercase;
  }
  .film-band-dark .film-spec-chip { border: 1px solid #2a2a2a; color: var(--pure-white); background: #101010; }
  .film-band-white .film-spec-chip { border: 1px solid var(--black); color: var(--black); background: #f4f4f2; }
  .film-piece-row { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 2rem; }
  .film-piece-card {
    display: flex; align-items: center; gap: 0.75rem; padding: 0.55rem 0.85rem 0.55rem 0.55rem;
    cursor: pointer; transition: all 0.2s;
  }
  .film-band-dark .film-piece-card { border: 1px solid #262626; background: #111; color: var(--pure-white); }
  .film-band-dark .film-piece-card:hover { border-color: var(--acid); }
  .film-band-white .film-piece-card { border: 1px solid #d8d8d8; background: #fafafa; color: var(--black); }
  .film-band-white .film-piece-card:hover { border-color: var(--black); }
  .film-piece-card img { width: 48px; height: 48px; object-fit: cover; display: block; background: #f5f5f5; }

  /* ── SHOP PAGE (StreetSouk /shop) ── */
  .shop-hero { padding: 7.5rem 2rem 2.5rem; background: var(--black); border-bottom: 1px solid var(--grey3); }
  .shop-filter-bar {
    background: var(--acid); color: var(--black); padding: 0 2rem;
    display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap;
    border-top: 1px solid var(--black); border-bottom: 1px solid var(--black);
  }
  .shop-tabs { display: flex; gap: 1.5rem; flex-wrap: wrap; }
  .shop-tab {
    background: none; border: none; border-bottom: 3px solid transparent; padding: 0.9rem 0.2rem;
    font-family: 'Space Mono', monospace; font-size: 0.65rem; font-weight: 700; letter-spacing: 0.16em;
    text-transform: uppercase; color: var(--black); cursor: pointer; opacity: 0.7;
  }
  .shop-tab.active, .shop-tab:hover { opacity: 1; border-bottom-color: var(--black); }
  .shop-search-dark {
    background: rgba(0,0,0,0.08); border: 1px solid var(--black); color: var(--black);
    padding: 0.45rem 0.9rem; font-family: 'Space Mono', monospace; font-size: 0.65rem; outline: none; min-width: 220px;
  }
  .shop-search-dark::placeholder { color: rgba(0,0,0,0.65); }
  .dark-product-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
  .dark-card { cursor: pointer; background: var(--black); border: 1px solid #1e1e1e; transition: border-color 0.2s; }
  .dark-card:hover { border-color: var(--acid); }
  .dark-card-img { position: relative; aspect-ratio: 1/1; background: #101010; overflow: hidden; }
  .dark-card-img img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .dark-card-info { padding: 1rem; }
  .dark-card-name { font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.95rem; color: var(--acid); text-transform: uppercase; margin-bottom: 0.3rem; }
  .dark-card-price { font-family: 'Space Mono', monospace; font-size: 0.78rem; color: var(--pure-white); }

  /* ── PRODUCT PAGE ── */
  .product-page { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem; padding-top: 4rem; }
  .product-images { position: sticky; top: 104px; }
  .product-main-img { width: 100%; aspect-ratio: 1/1; object-fit: contain; background: #f6f6f6; margin-bottom: 0.8rem; border: 1px solid var(--grey3); transition: opacity 0.15s ease; }
  .product-thumbs { display: flex; gap: 0.6rem; flex-wrap: wrap; }
  .product-thumb { width: 70px; height: 70px; object-fit: cover; cursor: pointer; border: 2px solid transparent; transition: border-color 0.2s; opacity: 0.7; background: #f6f6f6; }
  .product-thumb.active, .product-thumb:hover { border-color: var(--acid); opacity: 1; }
  .product-detail-name { font-family: 'Syne', sans-serif; font-weight: 800; font-size: clamp(1.9rem, 3.5vw, 2.7rem); line-height: 1; margin-bottom: 0.6rem; text-transform: uppercase; }
  .product-detail-price { font-family: 'Space Mono', monospace; font-size: 1.15rem; color: var(--acid); margin-bottom: 1.5rem; font-weight: 700; }
  .size-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.5rem; margin-bottom: 1.5rem; }
  .size-btn {
    padding: 0.65rem; text-align: center; border: 1px solid var(--grey3); background: var(--grey);
    color: var(--text-muted); font-family: 'Space Mono', monospace; font-size: 0.65rem;
    cursor: pointer; transition: all 0.2s; letter-spacing: 0.1em;
  }
  .size-btn:hover { border-color: var(--acid); color: var(--pure-white); }
  .size-btn.selected { background: var(--acid); border-color: var(--acid); color: var(--black); font-weight: 700; }
  .size-btn.disabled { opacity: 0.3; cursor: not-allowed; }
  .qty-control { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.5rem; }
  .qty-btn { width: 36px; height: 36px; background: var(--grey2); border: 1px solid var(--grey3); color: var(--pure-white); font-size: 1.1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s; }
  .qty-btn:hover { border-color: var(--acid); }
  .qty-num { font-family: 'Space Mono', monospace; font-size: 1rem; min-width: 2rem; text-align: center; }

  /* ── CART DRAWER ── */
  .cart-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.75); z-index: 1500; }
  .cart-drawer {
    position: fixed; top: 0; right: 0; bottom: 0; width: 420px; max-width: 100vw;
    background: var(--black); z-index: 1600; display: flex; flex-direction: column;
    transform: translateX(100%); transition: transform 0.35s cubic-bezier(0.4,0,0.2,1);
    border-left: 1px solid var(--acid);
  }
  .cart-drawer.open { transform: translateX(0); }
  .cart-drawer-header { display: flex; justify-content: space-between; align-items: center; padding: 1.5rem; border-bottom: 1px solid var(--grey3); }
  .cart-drawer-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.3rem; text-transform: uppercase; color: var(--acid); }
  .cart-close { background: none; border: none; color: var(--pure-white); font-size: 1.3rem; cursor: pointer; }
  .cart-items { flex: 1; overflow-y: auto; padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
  .cart-item { display: grid; grid-template-columns: 72px 1fr auto; gap: 0.8rem; padding: 0.8rem; background: var(--grey2); border: 1px solid var(--grey3); }
  .cart-item img { width: 72px; height: 72px; object-fit: cover; background: #f6f6f6; }
  .cart-item-name { font-weight: 700; font-size: 0.88rem; margin-bottom: 0.2rem; }
  .cart-item-meta { font-family: 'Space Mono', monospace; font-size: 0.6rem; color: var(--text-muted); }
  .cart-remove { background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 1rem; transition: color 0.2s; }
  .cart-remove:hover { color: var(--crimson); }
  .cart-footer { padding: 1.5rem; border-top: 1px solid var(--grey3); }
  .cart-total-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.2rem; }
  .cart-total-label { font-family: 'Space Mono', monospace; font-size: 0.65rem; letter-spacing: 0.15em; color: var(--text-muted); }
  .cart-total-value { font-family: 'Space Mono', monospace; font-size: 1rem; color: var(--acid); font-weight: 700; }

  /* ── CHECKOUT ── */
  .checkout-page { padding: 7rem 2rem 3rem; max-width: 1100px; margin: 0 auto; }
  .checkout-grid { display: grid; grid-template-columns: 1fr 380px; gap: 2.5rem; }
  .checkout-card { background: var(--grey); border: 1px solid var(--grey3); padding: 1.8rem; margin-bottom: 1.5rem; }
  .checkout-card-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.15rem; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 1.5rem; padding-bottom: 0.8rem; border-bottom: 1px solid var(--grey3); }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
  .form-group { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 1rem; }
  .form-label { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.2em; color: var(--text-muted); text-transform: uppercase; }
  .form-input {
    background: var(--grey2); border: 1px solid var(--grey3); border-bottom: 2px solid var(--green);
    color: var(--pure-white); padding: 0.75rem 1rem; font-family: 'Nunito', sans-serif; font-size: 0.95rem;
    outline: none; transition: border-color 0.2s; width: 100%;
  }
  .form-input:focus { border-bottom-color: var(--acid); }
  .form-select { background: var(--grey2); border: 1px solid var(--grey3); border-bottom: 2px solid var(--green); color: var(--pure-white); padding: 0.75rem 1rem; font-family: 'Nunito', sans-serif; font-size: 0.95rem; outline: none; width: 100%; cursor: pointer; }
  .pay-option { display: flex; align-items: center; gap: 1rem; padding: 1rem; border: 1px solid var(--grey3); cursor: pointer; transition: border-color 0.2s; margin-bottom: 0.8rem; }
  .pay-option.selected { border-color: var(--acid); background: rgba(94,255,21,0.06); }
  .pay-option-radio { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--grey3); flex-shrink: 0; transition: all 0.2s; }
  .pay-option.selected .pay-option-radio { border-color: var(--acid); background: var(--acid); }
  .order-summary-item { display: flex; justify-content: space-between; padding: 0.7rem 0; border-bottom: 1px solid var(--grey3); font-size: 0.9rem; }
  .order-summary-total { display: flex; justify-content: space-between; padding: 1rem 0 0; font-weight: 700; font-family: 'Space Mono', monospace; }
  .stepper { display: flex; gap: 0; margin-bottom: 2.5rem; }
  .step { flex: 1; text-align: center; padding: 0.8rem; font-family: 'Space Mono', monospace; font-size: 0.6rem; letter-spacing: 0.15em; text-transform: uppercase; border-bottom: 2px solid var(--grey3); color: var(--text-muted); }
  .step.active { border-bottom-color: var(--acid); color: var(--acid); }
  .step.done { border-bottom-color: var(--green); color: var(--acid); }
  .referral-input-row { display: flex; gap: 0.5rem; }
  .referral-status { font-family: 'Space Mono', monospace; font-size: 0.6rem; margin-top: 0.5rem; }

  /* ── CREATORS PAGE ── */
  .creators-page { min-height: 100vh; background: var(--black); padding-top: 6rem; }
  .creators-login { max-width: 460px; margin: 0 auto; padding: 4rem 2rem; }
  .creators-dashboard { padding: 2rem; max-width: 900px; margin: 0 auto; }
  .stat-card { background: var(--grey); border: 1px solid var(--grey3); border-top: 3px solid var(--acid); padding: 1.5rem; text-align: center; }
  .stat-value { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 2rem; color: var(--acid); }
  .stat-label { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.2em; color: var(--text-muted); margin-top: 0.3rem; }

  /* ── TOAST ── */
  .toast {
    position: fixed; bottom: 2rem; left: 50%; transform: translateX(-50%) translateY(100px);
    background: var(--acid); color: var(--black); font-weight: 700; padding: 0.85rem 1.8rem;
    font-family: 'Space Mono', monospace; font-size: 0.65rem; letter-spacing: 0.15em;
    z-index: 9999; transition: transform 0.3s; white-space: nowrap;
  }
  .toast.show { transform: translateX(-50%) translateY(0); }

  /* ── SOCIAL / INSTAGRAM PAGE ── */
  .ig-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
  .ig-card { position: relative; aspect-ratio: 1/1; overflow: hidden; background: var(--grey2); border: 1px solid var(--acid); cursor: pointer; }
  .ig-card img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
  .ig-card:hover img { transform: scale(1.06); }
  .ig-card-overlay {
    position: absolute; inset: 0; background: rgba(0,0,0,0.72);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 0.4rem; padding: 1rem; text-align: center; opacity: 0; transition: opacity 0.25s;
  }
  .ig-card:hover .ig-card-overlay { opacity: 1; }

  /* ── NEWSLETTER & FOOTER (StreetSouk × SnugWrld) ── */
  .newsletter-band { background: var(--black); border-top: 1px solid var(--grey3); padding: 3.5rem 2rem; }
  .newsletter-inner { max-width: 1400px; margin: 0 auto; display: flex; justify-content: space-between; align-items: flex-end; gap: 2rem; flex-wrap: wrap; }
  .newsletter-form { display: flex; align-items: stretch; gap: 0; max-width: 460px; width: 100%; }
  .newsletter-input {
    flex: 1; background: transparent; border: none; border-bottom: 1px solid #555; color: var(--pure-white);
    padding: 0.85rem 0.6rem; font-family: 'Space Mono', monospace; font-size: 0.7rem; outline: none;
  }
  .newsletter-input:focus { border-bottom-color: var(--acid); }
  .mega-wordmark {
    border-top: 1px solid #181818; border-bottom: 1px solid #181818; padding: 1.5rem 2rem;
    text-align: center; overflow: hidden; background: var(--black);
  }
  .mega-wordmark-text {
    font-family: 'Syne', sans-serif; font-weight: 800; font-size: clamp(2.8rem, 11vw, 8.5rem);
    line-height: 0.9; letter-spacing: -0.03em; color: var(--acid); text-transform: uppercase;
    display: inline-flex; align-items: center; gap: 1rem;
  }
  .footer { background: var(--black); padding: 3.5rem 2rem 2rem; }
  .footer-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 3rem; max-width: 1400px; margin: 0 auto 2.5rem; }
  .footer-brand { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 2rem; color: var(--pure-white); margin-bottom: 0.8rem; display: flex; align-items: center; gap: 0.6rem; }
  .footer-brand img { height: 34px; width: auto; display: block; object-fit: contain; }
  .footer-brand span { color: var(--acid); }
  .footer-tagline { font-family: 'Cormorant Garamond', serif; font-style: italic; color: var(--text-muted); font-size: 0.95rem; }
  .footer-col-title { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.3em; color: var(--acid); text-transform: uppercase; margin-bottom: 1.2rem; }
  .footer-link { display: block; color: var(--text-muted); font-size: 0.86rem; margin-bottom: 0.7rem; cursor: pointer; transition: color 0.2s; text-decoration: none; }
  .footer-link:hover { color: var(--pure-white); }
  .footer-trust { max-width: 1400px; margin: 0 auto 1.5rem; padding: 0.9rem 1.2rem; background: var(--pure-white); color: var(--black); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.8rem; font-family: 'Space Mono', monospace; font-size: 0.58rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
  .footer-bottom { display: flex; justify-content: space-between; align-items: center; max-width: 1400px; margin: 0 auto; padding-top: 1.5rem; border-top: 1px solid #1b1b1b; font-family: 'Space Mono', monospace; font-size: 0.55rem; color: var(--text-muted); }

  /* ── EMPTY STATE & MODAL ── */
  .empty-state { text-align: center; padding: 5rem 2rem; color: var(--text-muted); }
  .empty-state-icon { font-size: 3rem; margin-bottom: 1rem; }
  .empty-state-text { font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: 1.2rem; }
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.9); z-index: 3000; display: flex; align-items: center; justify-content: center; padding: 1rem; }
  .modal-box { background: var(--grey); border: 1px solid var(--acid); width: 100%; max-width: 460px; padding: 2rem; }
  .modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
  .modal-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.35rem; color: var(--acid); text-transform: uppercase; }
  .modal-close { background: none; border: none; color: var(--pure-white); font-size: 1.3rem; cursor: pointer; }

  /* ── MOBILE ── */
  .mobile-menu {
    position: fixed; top: 86px; left: 0; right: 0; background: var(--black);
    border-bottom: 2px solid var(--acid); z-index: 900; padding: 1.5rem;
    display: flex; flex-direction: column; gap: 1rem;
    transform: translateY(-120%); opacity: 0; transition: all 0.3s; pointer-events: none;
  }
  .mobile-menu.open { transform: translateY(0); opacity: 1; pointer-events: all; }

  @media (max-width: 1024px) {
    .wardrobe-grid, .dark-product-grid { grid-template-columns: repeat(2, 1fr); }
    .shoot-grid { grid-template-columns: 1fr; }
    .film-inner, .film-inner.reversed { grid-template-columns: 1fr; gap: 2rem; }
    .film-inner.reversed .film-stage { order: -1; }
    .footer-grid { grid-template-columns: 1fr 1fr; gap: 2rem; }
    .checkout-grid { grid-template-columns: 1fr; }
    .product-page { grid-template-columns: 1fr; }
    .product-images { position: static; }
  }
  @media (max-width: 768px) {
    .utility-bar { padding: 0 1rem; font-size: 0.48rem; }
    .utility-bar-hide { display: none; }
    .nav { padding: 0 1rem; }
    .nav-links, .nav-currency { display: none; }
    .hamburger { display: flex; }
    .nav-logo { position: static; transform: none; }
    .hero { height: 78vh; min-height: 480px; }
    .hero-content { padding: 2rem 1.2rem; }
    .hero-vert { display: none; }
    .hero-btns { flex-direction: column; align-items: stretch; }
    .wardrobe-band, .shoot-band { padding: 3rem 1rem; }
    .wardrobe-grid, .dark-product-grid { grid-template-columns: repeat(2, 1fr); gap: 0.8rem; }
    .form-row { grid-template-columns: 1fr; }
    .footer-grid { grid-template-columns: 1fr; gap: 2rem; }
    .ig-grid { grid-template-columns: repeat(2, 1fr); gap: 0.7rem; }
    .footer-bottom { flex-direction: column; gap: 1rem; text-align: center; }
    .section { padding: 3rem 1rem; }
    .cart-drawer { width: 100%; }
  }
  @keyframes fadeUp { from { opacity:0; transform: translateY(20px); } to { opacity:1; transform: translateY(0); } }
  .fade-up { animation: fadeUp 0.5s ease forwards; }

  /* ── PASSWORD DROP GATE ── */
  .gate-screen {
    min-height: 100vh; width: 100%; background: var(--black); color: var(--pure-white);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 2rem 1.25rem; position: relative; overflow: hidden;
    background-image:
      radial-gradient(circle at 50% 30%, rgba(94,255,21,0.12), transparent 55%),
      linear-gradient(rgba(94,255,21,0.04) 1px, transparent 1px),
      linear-gradient(90deg, rgba(94,255,21,0.04) 1px, transparent 1px);
    background-size: 100% 100%, 48px 48px, 48px 48px;
  }
  .gate-box {
    width: 100%; max-width: 470px; background: rgba(12,13,12,0.96);
    border: 1px solid var(--acid); padding: 2.3rem 2rem; position: relative; z-index: 2;
    box-shadow: 0 28px 80px rgba(0,0,0,0.85);
  }
  .gate-logo { width: 76px; height: auto; display: block; margin: 0 auto 1rem; }
  .gate-eyebrow {
    font-family: 'Space Mono', monospace; font-size: 0.56rem; letter-spacing: 0.34em;
    color: var(--acid); text-align: center; text-transform: uppercase; margin-bottom: 0.65rem;
  }
  .gate-title {
    font-family: 'Syne', sans-serif; font-weight: 800; font-size: clamp(2rem, 6vw, 2.7rem);
    text-align: center; line-height: 0.95; text-transform: uppercase; margin-bottom: 0.7rem;
  }
  .gate-sub {
    font-family: 'Nunito', sans-serif; font-size: 0.92rem; color: var(--text-muted);
    text-align: center; line-height: 1.55; margin-bottom: 1.6rem;
  }
  .gate-divider { border: none; border-top: 1px solid #232523; margin: 1.5rem 0; }
`;

// ── SUPPORT / TRACKING / POLICY MODAL ───────────────────────────────────────
function SupportModal({ tab, setTab, onClose }) {
  const [trackRef, setTrackRef] = useState("");
  const [trackEmail, setTrackEmail] = useState("");
  const [tracking, setTracking] = useState(false);
  const [trackResult, setTrackResult] = useState(null);
  const [trackErr, setTrackErr] = useState("");

  useEffect(() => {
    if (tab !== "track") return;
    try {
      const saved = JSON.parse(localStorage.getItem("otg_last_order") || "null");
      if (saved) {
        if (saved.ref && !trackRef) setTrackRef(saved.ref);
        if (saved.email && !trackEmail) setTrackEmail(saved.email);
      }
    } catch {}
  }, [tab]);

  if (!tab) return null;
  const tabs = [
    { key: "track", label: "Track Order" },
    { key: "shipping", label: "Shipping" },
    { key: "returns", label: "Returns" },
    { key: "care", label: "Care" },
    { key: "privacy", label: "Privacy & Terms" },
  ];

  const handleTrackLookup = async (e) => {
    e.preventDefault();
    setTracking(true);
    setTrackErr("");
    setTrackResult(null);
    try {
      let data = null;
      try {
        const res = await fetch("/api/track-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderRef: trackRef.trim(), email: trackEmail.trim() }),
        });
        data = await res.json();
      } catch {
        data = await trackOrder(trackRef.trim(), trackEmail.trim());
      }
      if (data?.ok && data.order) setTrackResult(data.order);
      else setTrackErr(data?.error || "Could not find an order matching those details.");
    } finally {
      setTracking(false);
    }
  };

  const getStageIndex = (status) => {
    const s = String(status || "").toLowerCase();
    if (s.includes("deliver")) return 3;
    if (s.includes("ship") || s.includes("dispatch") || s.includes("transit")) return 2;
    if (s.includes("pack") || s.includes("process")) return 1;
    return 0;
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box"
        style={{ maxWidth: "660px", maxHeight: "84vh", overflowY: "auto" }}
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="modal-title">
            {tab === "track" && "Track Your Order"}
            {tab === "shipping" && "Shipping & Delivery"}
            {tab === "returns" && "Returns & Exchanges"}
            {tab === "care" && "Garment Care"}
            {tab === "privacy" && "Privacy & Terms"}
          </span>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "1.4rem" }}>
          {tabs.map(t => (
            <button
              key={t.key}
              className={`size-btn ${tab === t.key ? "selected" : ""}`}
              style={{ padding: "0.45rem 0.9rem", fontSize: "0.62rem", minWidth: "auto", width: "auto", height: "auto" }}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "track" && (
          <div style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.6 }}>
            <p style={{ marginBottom: "1.1rem" }}>
              Enter the email address used at checkout (and optional Order Reference) to check your real-time OTG dispatch status.
            </p>
            <form onSubmit={handleTrackLookup} style={{ display: "grid", gap: "0.85rem", marginBottom: "1.2rem" }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Checkout Email *</label>
                <input
                  className="form-input"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={trackEmail}
                  onChange={e => setTrackEmail(e.target.value)}
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Order Reference (Optional)</label>
                <input
                  className="form-input"
                  placeholder="e.g. OTG-COD-17... or leave blank for latest"
                  value={trackRef}
                  onChange={e => setTrackRef(e.target.value)}
                />
              </div>
              <button className="btn btn-acid" style={{ width: "100%", justifyContent: "center" }} disabled={tracking}>
                {tracking ? "Checking Order..." : "Check Order Status →"}
              </button>
            </form>

            {trackErr && (
              <div style={{ padding: "0.9rem", border: "1px solid var(--crimson)", background: "rgba(247,0,0,0.08)", color: "#ff7878", fontFamily: "'Space Mono',monospace", fontSize: "0.68rem", marginBottom: "1rem" }}>
                {trackErr}
              </div>
            )}

            {trackResult && (() => {
              const stageIdx = getStageIndex(trackResult.status);
              const stages = ["Confirmed", "Packing", "Out For Delivery", "Delivered"];
              return (
                <div style={{ padding: "1.1rem", border: "1px solid var(--acid)", background: "#0e0f0e" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.9rem" }}>
                    <span style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.62rem", color: "var(--acid)" }}>
                      REF: {trackResult.payment_ref}
                    </span>
                    <span style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.62rem", color: "var(--pure-white)", textTransform: "uppercase" }}>
                      STATUS: {String(trackResult.status).replace(/_/g, " ")}
                    </span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0.35rem", marginBottom: "1rem" }}>
                    {stages.map((st, idx) => (
                      <div
                        key={st}
                        style={{
                          padding: "0.45rem 0.3rem",
                          textAlign: "center",
                          fontFamily: "'Space Mono',monospace",
                          fontSize: "0.5rem",
                          letterSpacing: "0.06em",
                          borderTop: `3px solid ${idx <= stageIdx ? "var(--acid)" : "#2c2c2c"}`,
                          color: idx <= stageIdx ? "var(--acid)" : "var(--text-muted)",
                          background: idx <= stageIdx ? "rgba(94,255,21,0.07)" : "transparent",
                        }}
                      >
                        {st}
                      </div>
                    ))}
                  </div>
                  {trackResult.items_text && (
                    <div style={{ color: "var(--pure-white)", marginBottom: "0.4rem", fontSize: "0.84rem" }}>
                      <strong>Items:</strong> {trackResult.items_text}
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.6rem", fontFamily: "'Space Mono',monospace", fontSize: "0.66rem", color: "var(--text-muted)" }}>
                    <span>Total: {fmt(trackResult.total)}</span>
                    {trackResult.delivery_zone && <span>{trackResult.delivery_zone}</span>}
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {tab === "shipping" && (
          <div style={{ fontSize: "0.86rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
            <div style={{ padding: "1rem", background: "rgba(26,107,58,0.08)", border: "1px solid rgba(26,107,58,0.25)", marginBottom: "1.2rem" }}>
              <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.58rem", color: "var(--green-bright)", letterSpacing: "0.18em", marginBottom: "0.4rem" }}>
                DELIVERY TIMELINE
              </div>
              <p style={{ color: "var(--white)", marginBottom: "0.3rem" }}>
                • <strong>Lagos Orders:</strong> 2–5 working days after order confirmation.
              </p>
              <p style={{ color: "var(--white)", marginBottom: "0.3rem" }}>
                • <strong>Outside Lagos (Nationwide):</strong> 5–7 working days via dispatch partner.
              </p>
              <p style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>
                Orders placed via Bachs or Cash on Delivery receive confirmation via email and WhatsApp dispatch updates.
              </p>
            </div>

            <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.58rem", color: "var(--green-bright)", letterSpacing: "0.18em", marginBottom: "0.6rem" }}>
              DELIVERY RATES BY ZONE
            </div>
            <div style={{ maxHeight: "260px", overflowY: "auto", border: "1px solid var(--grey3)" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <tbody>
                  {DELIVERY_ZONES.map(z => (
                    <tr key={z.name} style={{ borderBottom: "1px solid var(--grey3)" }}>
                      <td style={{ padding: "0.55rem 0.75rem", color: "var(--white)" }}>{z.name}</td>
                      <td style={{ padding: "0.55rem 0.75rem", textAlign: "right", fontFamily: "'Space Mono',monospace", color: "var(--green-bright)", whiteSpace: "nowrap" }}>
                        {fmt(z.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "returns" && (
          <div style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.7 }}>
            <div style={{ padding: "1rem", background: "rgba(26,107,58,0.08)", border: "1px solid rgba(26,107,58,0.25)", marginBottom: "1.2rem" }}>
              <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.58rem", color: "var(--green-bright)", letterSpacing: "0.18em", marginBottom: "0.4rem" }}>
                7-DAY RETURN & EXCHANGE WINDOW
              </div>
              <p style={{ color: "var(--white)" }}>
                You may request an exchange or return within <strong>7 days</strong> of receiving your order.
              </p>
            </div>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>1. Eligibility:</strong> Garments must be unworn, unwashed, free of stains, deodorant, or scent, and returned in original packaging with tags intact.
            </p>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>2. Size Exchanges & Faulty Items:</strong> If you received a defective, damaged, or incorrect item, OTG covers replacement delivery at no extra cost. Size exchanges are subject to remaining drop stock (each piece is limited to 23 units).
            </p>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>3. Non-Returnable Items:</strong> Items damaged through wear, improper washing, or returned after the 7-day window cannot be accepted.
            </p>
            <p style={{ marginBottom: "1.2rem" }}>
              <strong style={{ color: "var(--white)" }}>4. How to Initiate:</strong> Message us on WhatsApp (<strong style={{ color: "var(--white)" }}>+234 813 643 7912</strong>) or email <strong style={{ color: "var(--white)" }}>otgttw.001@gmail.com</strong> with your Order Reference and clear photos. Approved refunds or exchanges are processed within 3–5 working days after inspection.
            </p>
            <div style={{ display: "flex", gap: "0.8rem", flexWrap: "wrap" }}>
              <a className="btn btn-green" style={{ fontSize: "0.58rem" }} href="https://wa.me/2348136437912?text=Hi+OTG%2C+I+would+like+to+request+a+return+or+exchange" target="_blank" rel="noopener noreferrer">
                Request via WhatsApp →
              </a>
              <a className="btn btn-outline" style={{ fontSize: "0.58rem" }} href="mailto:otgttw.001@gmail.com?subject=OTG%20Return%20%2F%20Exchange%20Request">
                Email Support
              </a>
            </div>
          </div>
        )}

        {tab === "care" && (
          <div style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>Wash Cold, Inside-Out:</strong> Machine wash gently in cold water with similar colours to protect cotton weight and pigment.
            </p>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>No Bleach or Harsh Detergents:</strong> Avoid bleach and strong stain removers that fade deep dyes and tonal graphics.
            </p>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>Air Dry Only:</strong> Hang or lay flat to dry in the shade — skip high-heat tumble drying to prevent shrinkage.
            </p>
            <p>
              <strong style={{ color: "var(--white)" }}>Low Heat Ironing:</strong> Iron inside-out on low heat and never iron directly over screen-printed or embossed OTG graphics.
            </p>
          </div>
        )}

        {tab === "privacy" && (
          <div style={{ fontSize: "0.88rem", color: "var(--text-muted)", lineHeight: 1.75 }}>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>Order Information:</strong> Your name, email, phone number, and delivery address are collected strictly to confirm, fulfil, and deliver your order.
            </p>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>Payment Security:</strong> All online transactions are processed securely via <strong>Bachs</strong>. OTG never sees or stores your card details or banking PINs.
            </p>
            <p style={{ marginBottom: "0.9rem" }}>
              <strong style={{ color: "var(--white)" }}>Limited Drop Terms:</strong> All pieces are priced in Nigerian Naira (₦) and sold on a first-come basis while stock lasts (23 pieces per style).
            </p>
            <p>
              <strong style={{ color: "var(--white)" }}>Questions:</strong> Reach us anytime at <strong style={{ color: "var(--white)" }}>otgttw.001@gmail.com</strong> or <strong style={{ color: "var(--white)" }}>+234 813 643 7912</strong>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── SIZE GUIDE MODAL ──────────────────────────────────────────────────────────
function SizeGuideModal({ open, onClose, category }) {
  if (!open) return null;
  const chart = category === "girls" ? SIZE_CHART.girls : SIZE_CHART.unisex;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: "520px" }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <span className="modal-title">Size Guide</span>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginBottom: "1rem", lineHeight: 1.5 }}>
          All measurements in inches, garment measured flat. If you're between sizes, size up.
        </p>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--grey3)" }}>
              {["SIZE","CHEST (IN)","LENGTH (IN)","SHOULDER (IN)"].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "0.5rem", fontFamily: "'Space Mono',monospace", fontSize: "0.58rem", color: "var(--green-bright)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chart.map(row => (
              <tr key={row.size} style={{ borderBottom: "1px solid var(--grey3)" }}>
                <td style={{ padding: "0.6rem 0.5rem", fontWeight: 700 }}>{row.size}</td>
                <td style={{ padding: "0.6rem 0.5rem", fontFamily: "'Space Mono',monospace", fontSize: "0.8rem", color: "var(--text-muted)" }}>{row.chest}</td>
                <td style={{ padding: "0.6rem 0.5rem", fontFamily: "'Space Mono',monospace", fontSize: "0.8rem", color: "var(--text-muted)" }}>{row.length}</td>
                <td style={{ padding: "0.6rem 0.5rem", fontFamily: "'Space Mono',monospace", fontSize: "0.8rem", color: "var(--text-muted)" }}>{row.shoulder}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── NAV ───────────────────────────────────────────────────────────────────────
function Nav({ page, setPage, cartCount, openCart, mobileOpen, setMobileOpen, onSupport }) {
  const pages = [
    { key: "home", label: "OTG" },
    { key: "shop", label: "Wardrobe" },
    { key: "instagram", label: "Lookbook" },
    { key: "about", label: "About" },
    { key: "creators", label: "Creators" },
  ];
  return (
    <>
      <header className="site-header">
        <div className="utility-bar">
          <span className="utility-bar-hide">MEMBERS ONLY TILL JAN 23 · NATIONWIDE DELIVERY · SECURE BACHS CHECKOUT</span>
          <div style={{ display: "flex", alignItems: "center", gap: "1.2rem" }}>
            <span className="utility-loc" onClick={() => onSupport("track")}>
              TRACK ORDER
            </span>
            <span className="utility-loc" onClick={() => onSupport("shipping")}>
              📍 SHOPPING FROM LAGOS, NG ⌄
            </span>
          </div>
        </div>
        <nav className="nav">
          <div className="nav-links">
            {pages.map(p => (
              <button key={p.key} className={`nav-link ${page===p.key?"active":""}`} onClick={() => { setPage(p.key); setMobileOpen(false); }}>
                {p.label}
              </button>
            ))}
          </div>
          <div className="nav-logo" onClick={() => setPage("home")}>
            <img src="/otg-logo-green.png" alt="OTG Logo" className="nav-logo-img" />
            <div>OT<span>G</span></div>
          </div>
          <div className="nav-right">
            <span className="nav-currency">NGN ₦</span>
            <button className="cart-btn" onClick={openCart}>
              Bag {cartCount > 0 ? `(${cartCount})` : ""}
            </button>
            <button className="hamburger" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle Menu">
              <span /><span /><span />
            </button>
          </div>
        </nav>
      </header>
      <div className={`mobile-menu ${mobileOpen?"open":""}`}>
        {pages.map(p => (
          <button key={p.key} className={`nav-link ${page===p.key?"active":""}`} style={{fontSize:"0.85rem",letterSpacing:"0.14em",textAlign:"left",padding:"0.4rem 0"}} onClick={() => { setPage(p.key); setMobileOpen(false); }}>
            {p.label}
          </button>
        ))}
        <button className="btn btn-acid" style={{width:"100%",justifyContent:"center"}} onClick={() => { openCart(); setMobileOpen(false); }}>
          View Bag {cartCount > 0 ? `(${cartCount})` : ""}
        </button>
      </div>
    </>
  );
}

// ── CART DRAWER ───────────────────────────────────────────────────────────────
function CartDrawer({ cart, open, onClose, removeFromCart, setPage }) {
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  return (
    <>
      {open && <div className="cart-overlay" onClick={onClose} />}
      <div className={`cart-drawer ${open?"open":""}`}>
        <div className="cart-drawer-header">
          <span className="cart-drawer-title">Your Bag</span>
          <button className="cart-close" onClick={onClose}>✕</button>
        </div>
        <div className="cart-items">
          {cart.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🛍</div>
              <p className="empty-state-text">Your bag is empty</p>
            </div>
          ) : cart.map((item, idx) => (
            <div key={idx} className="cart-item">
              <img src={item.image} alt={item.name} onError={e => e.target.style.opacity="0.3"} />
              <div>
                <div className="cart-item-name">{item.name}</div>
                <div className="cart-item-meta">Size: {item.size} {item.color ? `· Color: ${item.color}` : ""} · Qty: {item.qty}</div>
                <div className="cart-item-meta" style={{color:"var(--green-bright)",marginTop:"0.3rem"}}>{fmt(item.price * item.qty)}</div>
              </div>
              <button className="cart-remove" onClick={() => removeFromCart(idx)}>✕</button>
            </div>
          ))}
        </div>
        {cart.length > 0 && (
          <div className="cart-footer">
            <div className="cart-total-row">
              <span className="cart-total-label">Subtotal</span>
              <span className="cart-total-value">{fmt(total)}</span>
            </div>
            <button className="btn btn-green" style={{width:"100%",justifyContent:"center",padding:"1rem"}} onClick={() => { onClose(); setPage("checkout"); }}>
              Proceed to Checkout →
            </button>
          </div>
        )}
      </div>
    </>
  );
}

// ── SNUG-STYLE PRODUCT CARD (White Flat-Lay + Hover Back Reveal + Swatches) ───
function getBackSrc(product, color, fallbackFront) {
  return (
    product.backImages?.[color] ||
    (fallbackFront ? fallbackFront.replace("-front.jpg", "-back.jpg") : product.backImage || fallbackFront)
  );
}

function SnugProductCard({ product, onOpen, stockMap }) {
  const [previewColor, setPreviewColor] = useState(product.colors?.[0] || "");
  const frontImg = product.colorImages?.[previewColor] || product.image;
  const backImg = getBackSrc(product, previewColor, frontImg);
  const { total, isSoldOut } = getProductStockSummary(product, stockMap);

  return (
    <div className="snug-card" onClick={() => onOpen(product, previewColor)}>
      <div className="snug-img-box" style={isSoldOut ? { opacity: 0.65, filter: "grayscale(35%)" } : undefined}>
        <img className="flip-img-front" src={frontImg} alt={`${product.name} - ${previewColor} front`} />
        {backImg && <img className="flip-img-back" src={backImg} alt={`${product.name} - ${previewColor} back`} />}
        {product.tag && <span className="snug-badge snug-badge-acid">{product.tag}</span>}
        <span className="snug-badge">{isSoldOut ? "SOLD OUT" : `${total} PCS`}</span>
        {!isSoldOut && (
          <button
            type="button"
            className="snug-quick-btn"
            title="Select Size & Buy"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(product, previewColor);
            }}
          >
            +
          </button>
        )}
      </div>
      <div className="snug-info">
        <div className="snug-name">{product.name}</div>
        <div className="snug-price">{fmt(product.price)}.00</div>
        <div className="snug-stock" style={isSoldOut ? { color: "var(--crimson)" } : undefined}>
          {isSoldOut ? "SOLD OUT · JOIN WAITLIST" : `In stock · ${previewColor} · ${total} left`}
        </div>
        {product.colorImages && (
          <div className="snug-swatches" onClick={e => e.stopPropagation()}>
            {Object.entries(product.colorImages).map(([cName, cImg]) => (
              <button
                key={cName}
                type="button"
                title={cName}
                className={`snug-swatch ${previewColor === cName ? "active" : ""}`}
                onClick={() => setPreviewColor(cName)}
              >
                <img src={cImg} alt={cName} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── CAMPAIGN VIDEO SHOWCASE SECTION ─────────────────────────────────────────
function CampaignFilmSection({ theme, reversed, tag, eyebrow, title, description, videoSrc, posterSrc, specs, pieces, primaryLabel, onPrimary, openProduct }) {
  const videoRef = useRef(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.defaultMuted = true;
    el.muted = true;
    el.playsInline = true;
    const tryPlay = () => {
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    };
    tryPlay();
  }, [videoSrc]);

  const toggleSound = () => {
    const el = videoRef.current;
    if (!el) return;
    const nextMuted = !muted;
    el.muted = nextMuted;
    if (!nextMuted && el.paused) {
      el.play().catch(() => {});
    }
    setMuted(nextMuted);
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  const isLight = theme === "white";
  const videoNode = (
    <div className="film-stage">
      <video
        ref={videoRef}
        className="film-video"
        src={videoSrc}
        poster={posterSrc}
        autoPlay
        loop
        muted={muted}
        playsInline
        preload="metadata"
        onClick={togglePlay}
      />
      <span className="film-tag">{tag}</span>
      <button type="button" className="film-audio-btn" onClick={toggleSound}>
        {muted ? "Unmute Audio" : "Mute Audio"}
      </button>
    </div>
  );

  const copyNode = (
    <div>
      <div className={isLight ? "wardrobe-eyebrow" : "section-eyebrow"}>{eyebrow}</div>
      <h2
        className="section-title"
        style={{ color: isLight ? "var(--black)" : "var(--acid)", marginBottom: "1rem" }}
      >
        {title}
      </h2>
      <p
        style={{
          color: isLight ? "#444" : "var(--text-muted)",
          fontSize: "1rem",
          lineHeight: 1.7,
          maxWidth: "560px",
        }}
      >
        {description}
      </p>
      <div className="film-spec-list">
        {specs.map((s) => (
          <span key={s} className="film-spec-chip">{s}</span>
        ))}
      </div>
      <div className="film-piece-row">
        {pieces.map((item, idx) => (
          <div
            key={idx}
            className="film-piece-card"
            onClick={() => openProduct(item.product, item.color)}
          >
            <img src={item.img} alt={item.label} />
            <div>
              <div style={{ fontFamily: "'Syne',sans-serif", fontWeight: 700, fontSize: "0.78rem", textTransform: "uppercase" }}>
                {item.label}
              </div>
              <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.62rem", color: isLight ? "#555" : "var(--acid)" }}>
                {item.sub}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: "0.85rem", flexWrap: "wrap" }}>
        <button className={isLight ? "btn-pill-dark" : "btn btn-acid"} onClick={onPrimary}>
          {primaryLabel}
        </button>
        <button
          type="button"
          className={isLight ? "btn-pill-dark" : "btn btn-outline"}
          style={isLight ? { background: "var(--acid)", borderColor: "var(--black)" } : {}}
          onClick={toggleSound}
        >
          {muted ? "Play With Sound" : "Sound Playing"}
        </button>
      </div>
    </div>
  );

  return (
    <section className={isLight ? "film-band-white" : "film-band-dark"}>
      <div className={`film-inner ${reversed ? "reversed" : ""}`}>
        {reversed ? (
          <>
            {copyNode}
            {videoNode}
          </>
        ) : (
          <>
            {videoNode}
            {copyNode}
          </>
        )}
      </div>
    </section>
  );
}

// ── HOME PAGE (StreetSouk × SnugWrld Rebuild — 100% OTG Pieces) ───────────────
function HomePage({ setPage, openProduct, stockMap }) {
  const videoWrapRef = useRef(null);

  useEffect(() => {
    const wrap = videoWrapRef.current;
    const el = wrap ? wrap.querySelector('video') : null;
    if (!el) return;

    el.defaultMuted = true;
    el.muted = true;
    el.playsInline = true;

    const tryPlay = () => {
      el.muted = true;
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    };

    tryPlay();
    el.addEventListener('loadeddata', tryPlay);
    el.addEventListener('canplay', tryPlay);
    window.addEventListener('touchstart', tryPlay, { once: true, passive: true });
    window.addEventListener('click', tryPlay, { once: true, passive: true });

    return () => {
      el.removeEventListener('loadeddata', tryPlay);
      el.removeEventListener('canplay', tryPlay);
      window.removeEventListener('touchstart', tryPlay);
      window.removeEventListener('click', tryPlay);
    };
  }, []);

  const liberty = PRODUCTS.find(p => p.id === "otg-liberty-jersey") || PRODUCTS[0];
  const nocturne = PRODUCTS.find(p => p.id === "otg-nocturne") || PRODUCTS[0];
  const plainTee = PRODUCTS.find(p => p.id === "otg-plain-tee") || PRODUCTS[0];

  const railPieces = [
    ...Object.entries(liberty.colorImages || {}).map(([color, img]) => ({
      product: liberty,
      color,
      img,
      backImg: getBackSrc(liberty, color, img),
      title: `Liberty Jersey (${color})`,
    })),
    ...Object.entries(nocturne.colorImages || {}).map(([color, img]) => ({
      product: nocturne,
      color,
      img,
      backImg: getBackSrc(nocturne, color, img),
      title: `OTG Nocturne (${color})`,
    })),
    ...Object.entries(plainTee.colorImages || {}).slice(0, 4).map(([color, img]) => ({
      product: plainTee,
      color,
      img,
      backImg: getBackSrc(plainTee, color, img),
      title: `OTG Plain Tee (${color})`,
    })),
  ];

  const tickerText = "ON TO GOD · DROP 01 · LIBERTY JERSEY ₦33,528 · OTG NOCTURNE ₦20,000 · OTG PLAIN TEE ₦15,000 · LAGOS TO THE WORLD · ";

  return (
    <div>
      {/* STREETSOUK HERO */}
      <section className="hero">
        <div
          ref={videoWrapRef}
          style={{ position: "absolute", inset: 0, zIndex: 0 }}
          dangerouslySetInnerHTML={{
            __html: '<video class="hero-video" autoplay loop muted playsinline webkit-playsinline preload="auto" poster="/hero-poster.jpg"><source src="/hero.mp4" type="video/mp4" /></video>',
          }}
        />
        <div className="hero-overlay" />
        <div className="hero-content fade-up">
          <div className="hero-eyebrow" style={{ color: "var(--acid)", fontWeight: 700 }}>MEMBERS ONLY TILL JAN 23 · LAGOS, NG</div>
          <h1 className="hero-title">ON TO<br/>GOD</h1>
          <p className="hero-sub">
            Lagos luxury streetwear built on purpose. Limited 23-piece drops featuring the new Liberty Jersey, Nocturne, and OTG Essentials.
          </p>
          <div className="hero-btns">
            <button className="btn btn-acid" onClick={() => setPage("shop")}>Enter The Store →</button>
            <button className="btn btn-outline" onClick={() => openProduct(liberty, "Black / Green")}>Shop Liberty Jersey</button>
          </div>
        </div>
        <div className="hero-vert">DISCOVER WHAT MOVES THE CULTURE</div>
      </section>

      {/* SNUGWRLD MARQUEE TICKER */}
      <div className="marquee-bar">
        <div className="marquee-track">
          <span>{tickerText}</span>
          <span>{tickerText}</span>
          <span>{tickerText}</span>
        </div>
      </div>

      {/* SNUGWRLD WHITE WARDROBE GRID */}
      <section className="wardrobe-band">
        <div className="wardrobe-inner">
          <div className="wardrobe-header">
            <div>
              <div className="wardrobe-eyebrow">Fresh From On To God · Drop 01</div>
              <h2 className="wardrobe-title">General Wardrobe</h2>
            </div>
            <button className="wardrobe-link" onClick={() => setPage("shop")}>Shop All →</button>
          </div>
          <div className="wardrobe-grid">
            {PRODUCTS.map(p => (
              <SnugProductCard key={p.id} product={p} onOpen={openProduct} stockMap={stockMap} />
            ))}
          </div>
        </div>
      </section>

      {/* SNUGWRLD "SELECT A PIECE" HORIZONTAL CLOTHES RAIL */}
      <section className="rail-band">
        <div className="rail-scroll">
          {railPieces.map((item, idx) => {
            const { isSoldOut } = getProductStockSummary(item.product, stockMap);
            return (
              <div key={idx} className="rail-item" onClick={() => openProduct(item.product, item.color)}>
                <div className="rail-media" style={isSoldOut ? { opacity: 0.6, filter: "grayscale(40%)" } : undefined}>
                  <img className="flip-img-front" src={item.img} alt={`${item.title} front`} />
                  {item.backImg && <img className="flip-img-back" src={item.backImg} alt={`${item.title} back`} />}
                  {isSoldOut && <span className="snug-badge">SOLD OUT</span>}
                </div>
                <div className="rail-item-meta">
                  <div className="rail-item-title">{item.title}</div>
                  <div className="rail-item-sub" style={isSoldOut ? { color: "var(--crimson)" } : undefined}>
                    {isSoldOut ? "SOLD OUT" : fmt(item.product.price)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="rail-cta-wrap">
          <div className="rail-label">SELECT A PIECE</div>
          <button className="btn-pill-dark" onClick={() => setPage("shop")}>See All Products</button>
        </div>
      </section>

      {/* CAMPAIGN FILM 01: OTG LIBERTY JERSEY */}
      <CampaignFilmSection
        theme="dark"
        reversed={false}
        tag="FILM 01 · 18S"
        eyebrow="CAMPAIGN FILM 01 // LIBERTY DROP"
        title="OTG Liberty Jersey"
        description="Heavyweight engineered mesh football jersey featuring the Statue of Liberty artwork, contrast piping, collar detail, and 001 OnToGod back print across 6 signature colourways."
        videoSrc="/videos/liberty-promo.mp4"
        posterSrc="/videos/liberty-poster.jpg"
        specs={["NGN 33,528", "6 COLOURWAYS", "23 PIECES ONLY", "S · M · L · XL · XXL"]}
        pieces={[
          { product: liberty, color: "Black / Green", img: liberty.colorImages["Black / Green"], label: "Black / Green", sub: fmt(liberty.price) },
          { product: liberty, color: "Pink / White", img: liberty.colorImages["Pink / White"], label: "Pink / White", sub: fmt(liberty.price) },
          { product: liberty, color: "Purple / Orange", img: liberty.colorImages["Purple / Orange"], label: "Purple / Orange", sub: fmt(liberty.price) },
        ]}
        primaryLabel="Shop Liberty Jersey →"
        onPrimary={() => openProduct(liberty, "Black / Green")}
        openProduct={openProduct}
      />

      {/* STREETSOUK "THE SHOOT" LOOKBOOK (OTG OWN PIECES ONLY) */}
      <section className="shoot-band">
        <div className="wardrobe-header" style={{marginBottom:"2rem"}}>
          <div>
            <div className="section-eyebrow">Behind The Drop · Lagos</div>
            <h2 className="section-title" style={{color:"var(--acid)",marginBottom:0}}>The Shoot</h2>
          </div>
          <button className="btn btn-outline" style={{fontSize:"0.58rem"}} onClick={() => setPage("instagram")}>Open @ontogod.xyz ↗</button>
        </div>

        <div className="shoot-grid">
          {LOOKBOOK_SHOOT.slice(0, 1).map((shot) => {
            const targetProd = PRODUCTS.find(p => p.id === shot.productId) || liberty;
            return (
              <div key={shot.slot} className="shoot-frame" style={{minHeight:"520px"}} onClick={() => openProduct(targetProd, shot.color)}>
                <img src={shot.image} alt={shot.title} />
                <div className="shoot-caption">
                  <div>
                    <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.55rem",color:"var(--acid)",letterSpacing:"0.22em"}}>{shot.eyebrow}</div>
                    <div style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:"1.4rem",color:"var(--pure-white)"}}>{shot.title}</div>
                  </div>
                  <span className="btn btn-acid" style={{padding:"0.6rem 1.1rem",fontSize:"0.55rem"}}>{shot.cta || "Shop Now →"}</span>
                </div>
              </div>
            );
          })}
          <div className="shoot-stack" style={{ gridTemplateRows: "repeat(3, 1fr)" }}>
            {LOOKBOOK_SHOOT.slice(1).map((shot) => {
              const targetProd = PRODUCTS.find(p => p.id === shot.productId) || liberty;
              return (
                <div key={shot.slot} className="shoot-frame" onClick={() => openProduct(targetProd, shot.color)}>
                  <img src={shot.image} alt={shot.title} />
                  <div className="shoot-caption">
                    <div>
                      <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.52rem",color:"var(--acid)",letterSpacing:"0.2em"}}>{shot.eyebrow}</div>
                      <div style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:"1.05rem",color:"var(--pure-white)"}}>{shot.title}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CAMPAIGN FILM 02: PARCEL UNBOXING — NOCTURNE & PLAIN TEE */}
      <CampaignFilmSection
        theme="white"
        reversed={true}
        tag="FILM 02 · UNBOXING"
        eyebrow="CAMPAIGN FILM 02 // PARCEL DISPATCH"
        title="Hey!!! I Just Arrived"
        description="From the luxury OTG carrier bag and sealed dispatch pouch to the heavyweight 280gsm OTG Nocturne (₦20,000) and OTG Plain Tee (₦15,000) built for Lagos to the world."
        videoSrc="/videos/unboxing-promo.mp4"
        posterSrc="/videos/unboxing-poster.jpg"
        specs={["NOCTURNE NGN 20,000", "PLAIN TEE NGN 15,000", "8 COLOURWAYS", "OTG PACKAGING"]}
        pieces={[
          { product: nocturne, color: "Black", img: nocturne.colorImages["Black"], label: "OTG Nocturne", sub: fmt(nocturne.price) },
          { product: plainTee, color: "Purple", img: plainTee.colorImages["Purple"], label: "OTG Plain Tee", sub: fmt(plainTee.price) },
        ]}
        primaryLabel="Explore Full Wardrobe →"
        onPrimary={() => setPage("shop")}
        openProduct={openProduct}
      />

      {/* MANIFESTO + CREATORS */}
      <div style={{background:"var(--acid)",color:"var(--black)",padding:"3.2rem 2rem",textAlign:"center"}}>
        <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",letterSpacing:"0.4em",fontWeight:700,marginBottom:"0.8rem"}}>OTG MANIFESTO · IT&apos;S US</div>
        <p style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:"clamp(1.3rem,3vw,2.2rem)",maxWidth:"820px",margin:"0 auto",lineHeight:1.25,textTransform:"uppercase"}}>
          &ldquo;We don&apos;t follow trends. We build culture from Lagos to the world — On To God.&rdquo;
        </p>
      </div>

      <div className="section" style={{textAlign:"center"}}>
        <div className="section-eyebrow">Creators Program</div>
        <h2 className="section-title">Earn With OTG</h2>
        <div className="section-divider" style={{margin:"0 auto 2rem"}} />
        <p style={{color:"var(--text-muted)",fontSize:"1rem",maxWidth:"520px",margin:"0 auto 2rem",lineHeight:1.7}}>
          Share your creator code. Your people get 5% off, you earn 7% commission on every verified order.
        </p>
        <button className="btn btn-acid" onClick={() => window.open("https://wa.me/2348136437912?text=Hi+OTG%2C+I+want+to+become+a+creator","_blank")}>
          Become a Creator →
        </button>
      </div>
    </div>
  );
}

// ── SHOP PAGE CARD (StreetSouk E-Store with Hover Front/Back + Swatches) ──────
function ShopDarkCard({ product, onOpen, stockMap }) {
  const [previewColor, setPreviewColor] = useState(product.colors?.[0] || "");
  const frontImg = product.colorImages?.[previewColor] || product.image;
  const backImg = getBackSrc(product, previewColor, frontImg);
  const { total, isSoldOut } = getProductStockSummary(product, stockMap);

  return (
    <div className="dark-card" onClick={() => onOpen(product, previewColor)}>
      <div className="dark-card-img" style={isSoldOut ? { opacity: 0.55, filter: "grayscale(45%)" } : undefined}>
        <img className="flip-img-front" src={frontImg} alt={`${product.name} - ${previewColor} front`} />
        {backImg && <img className="flip-img-back" src={backImg} alt={`${product.name} - ${previewColor} back`} />}
        {product.tag && <span className="snug-badge snug-badge-acid">{product.tag}</span>}
        <span className="snug-badge">{isSoldOut ? "SOLD OUT" : `${total} LEFT`}</span>
      </div>
      <div className="dark-card-info">
        <div className="dark-card-name">{product.name}</div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:"0.5rem"}}>
          <span className="dark-card-price">{fmt(product.price)}</span>
          <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.55rem",color: isSoldOut ? "#ff6b6b" : "var(--text-muted)"}}>
            {isSoldOut ? "SOLD OUT" : (previewColor || `${product.colors?.length} COLORS`)}
          </span>
        </div>
        {product.colorImages && (
          <div className="snug-swatches" onClick={e => e.stopPropagation()}>
            {Object.entries(product.colorImages).map(([cName, cImg]) => (
              <button
                key={cName}
                type="button"
                title={cName}
                className={`snug-swatch ${previewColor === cName ? "active" : ""}`}
                style={{borderColor: previewColor === cName ? "var(--acid)" : "#333"}}
                onClick={() => setPreviewColor(cName)}
              >
                <img src={cImg} alt={cName} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── SHOP PAGE (StreetSouk E-Store) ────────────────────────────────────────────
function ShopPage({ setPage, openProduct, stockMap }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const cats = [
    { key: "all", label: "All Drops" },
    { key: "jerseys", label: "Jerseys" },
    { key: "tees", label: "Tees" },
  ];
  const filtered = PRODUCTS
    .filter(p => filter === "all" || p.category === filter)
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{minHeight:"100vh",background:"var(--black)"}}>
      <div className="shop-hero">
        <div style={{maxWidth:"1400px",margin:"0 auto"}}>
          <div className="section-eyebrow">ON TO GOD · OFFICIAL E-STORE</div>
          <h1 className="section-title" style={{color:"var(--acid)",marginBottom:"0.4rem"}}>OTG Wardrobe</h1>
          <p style={{color:"var(--text-muted)",fontSize:"0.92rem"}}>Only OTG pieces. Limited 23 units per style · Lagos &amp; Nationwide Delivery.</p>
        </div>
      </div>

      <div className="shop-filter-bar">
        <div className="shop-tabs">
          {cats.map(c => (
            <button key={c.key} className={`shop-tab ${filter===c.key?"active":""}`} onClick={() => setFilter(c.key)}>
              {c.label} ({c.key === "all" ? PRODUCTS.length : PRODUCTS.filter(p=>p.category===c.key).length})
            </button>
          ))}
        </div>
        <input
          className="shop-search-dark"
          placeholder="SEARCH OTG..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div style={{maxWidth:"1400px",margin:"0 auto",padding:"2.5rem 2rem 5rem"}}>
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🔍</div>
            <p className="empty-state-text">No products found</p>
          </div>
        ) : (
          <div className="dark-product-grid">
            {filtered.map(p => (
              <ShopDarkCard key={p.id} product={p} onOpen={openProduct} stockMap={stockMap} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── PRODUCT PAGE ──────────────────────────────────────────────────────────────
function ProductPage({ product, initialColor, addToCart, setPage, openSizeGuide, openSupport, stockMap }) {
  const defaultColor = initialColor && product.colors?.includes(initialColor) ? initialColor : (product.colors?.[0] || "");
  const [activeImg, setActiveImg] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState(defaultColor);
  const [viewSide, setViewSide] = useState("front");
  const [qty, setQty] = useState(1);
  const [stock, setStock] = useState(null);
  const [imgError, setImgError] = useState(false);
  const [waitEmail, setWaitEmail] = useState("");
  const [waitStatus, setWaitStatus] = useState("");
  const [waitBusy, setWaitBusy] = useState(false);

  const imgs = product.images?.length ? product.images : [product.image];
  const mergedSummary = getProductStockSummary(product, stock ? { ...stockMap, [product.id]: stock } : stockMap);
  const sizeStock = (s) => mergedSummary.perSize[s] ?? 0;
  const totalProductStock = mergedSummary.total;
  const isSoldOut = mergedSummary.isSoldOut;
  const maxQty = size ? Math.max(1, sizeStock(size)) : 1;
  const frontSrc = product.colorImages?.[color] || imgs[activeImg] || product.image;
  const backSrc = getBackSrc(product, color, frontSrc);
  const activeSrc = viewSide === "back" && backSrc ? backSrc : frontSrc;

  useEffect(() => {
    const startColor = initialColor && product.colors?.includes(initialColor) ? initialColor : (product.colors?.[0] || "");
    const mapped = product.colorImages?.[startColor];
    const startIdx = mapped ? Math.max(0, imgs.indexOf(mapped)) : 0;
    setActiveImg(startIdx);
    setSize("");
    setColor(startColor);
    setViewSide("front");
    setQty(1);
    setImgError(false);
    setStock(null);
    fetchStock(product.id).then(s => { if (s) setStock(s); });
    const toPreload = [...new Set([product.image, product.backImage, ...(product.images || []), ...Object.values(product.colorImages || {}), ...Object.values(product.backImages || {})])];
    toPreload.forEach((src) => {
      if (src) {
        const preloader = new window.Image();
        preloader.src = src;
      }
    });
  }, [product.id, initialColor]);

  useEffect(() => {
    setImgError(false);
  }, [activeSrc]);

  const handleColorSelect = (c) => {
    setColor(c);
    setViewSide("front");
    const mappedImg = product.colorImages?.[c];
    if (mappedImg) {
      const idx = imgs.indexOf(mappedImg);
      if (idx >= 0) setActiveImg(idx);
    }
  };

  const handleThumbSelect = (img, i) => {
    setActiveImg(i);
    setViewSide("front");
    if (product.colorImages) {
      const matched = Object.entries(product.colorImages).find(([, url]) => url === img);
      if (matched) setColor(matched[0]);
    }
  };

  return (
    <div style={{paddingTop:"86px",background:"var(--black)",minHeight:"100vh"}}>
      <div style={{maxWidth:"1400px",margin:"0 auto",padding:"2rem"}}>
        <button className="btn btn-outline" style={{marginBottom:"2rem",fontSize:"0.58rem",padding:"0.5rem 1rem"}} onClick={() => setPage("shop")}>
          ← Back to Shop
        </button>
        <div className="product-page">
          {/* IMAGES */}
          <div className="product-images">
            {imgError ? (
              <div style={{width:"100%",aspectRatio:"1/1",display:"flex",alignItems:"center",justifyContent:"center",background:"#1a1a1a",color:"#888",fontSize:"0.9rem",padding:"1rem",textAlign:"center",marginBottom:"0.8rem"}}>
                {product.name}
              </div>
            ) : (
              <img 
                className="product-main-img" 
                src={activeSrc} 
                alt={`${product.name}${color ? ` - ${color}` : ""} ${viewSide}`} 
                onLoad={() => setImgError(false)}
                onError={() => setImgError(true)}
              />
            )}
            <div style={{display:"flex",gap:"0.5rem",marginBottom:"0.8rem"}}>
              <button type="button" className={`size-btn ${viewSide==="front"?"selected":""}`} style={{flex:1}} onClick={() => setViewSide("front")}>FRONT</button>
              <button type="button" className={`size-btn ${viewSide==="back"?"selected":""}`} style={{flex:1}} onClick={() => setViewSide("back")}>BACK</button>
            </div>
            {imgs.length > 0 && (
              <div className="product-thumbs">
                {imgs.map((img, i) => (
                  <img key={i} className={`product-thumb ${frontSrc===img && viewSide==="front"?"active":""}`} src={img} alt="" onClick={() => handleThumbSelect(img, i)} onError={e => e.target.style.opacity="0.2"} />
                ))}
                {backSrc && (
                  <img className={`product-thumb ${viewSide==="back"?"active":""}`} src={backSrc} alt={`${product.name} back`} onClick={() => setViewSide("back")} onError={e => e.target.style.opacity="0.2"} />
                )}
              </div>
            )}
          </div>

          {/* DETAILS */}
          <div>
            <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap",marginBottom:"1rem"}}>
              {product.tag && <span className="product-tag" style={{position:"static",display:"inline-block"}}>{product.tag}</span>}
              {isSoldOut && (
                <span className="product-tag" style={{position:"static",display:"inline-block",background:"var(--crimson)",color:"var(--pure-white)"}}>
                  SOLD OUT
                </span>
              )}
            </div>
            <h1 className="product-detail-name">{product.name}</h1>
            <div className="product-detail-price">{fmt(product.price)}</div>
            <p style={{color:"var(--text-muted)",lineHeight:1.7,marginBottom:"2rem",fontSize:"0.95rem"}}>{product.description}</p>

            {/* COLORS */}
            {product.colors?.length > 0 && (
              <div style={{marginBottom:"1.5rem"}}>
                <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.2em",color:"var(--text-muted)",textTransform:"uppercase",marginBottom:"0.7rem"}}>
                  Colour {color && <span style={{color:"var(--green-bright)"}}>— {color}</span>}
                </div>
                <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap"}}>
                  {product.colors.map(c => (
                    <button 
                      key={c} 
                      className={`size-btn ${color===c?"selected":""}`}
                      style={{padding:"0.5rem 1.2rem",fontSize:"0.75rem",minWidth:"auto",height:"auto",width:"auto"}}
                      onClick={() => handleColorSelect(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* SIZES */}
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:"0.7rem"}}>
              <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.2em",color:"var(--text-muted)",textTransform:"uppercase"}}>
                {isSoldOut ? (
                  <span style={{color:"#ff6b6b"}}>Sold Out · 0 left</span>
                ) : (
                  <>
                    Select Size {size && <span style={{color:"var(--green-bright)"}}>— {size} ({sizeStock(size)} left)</span>}
                    {!size && <span style={{color:"var(--green-bright)"}}> · {totalProductStock} left</span>}
                  </>
                )}
              </span>
              <button
                onClick={() => openSizeGuide(product.category)}
                style={{background:"none",border:"none",color:"var(--green-bright)",fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.1em",textDecoration:"underline",cursor:"pointer"}}
              >
                Size Guide
              </button>
            </div>
            <div className="size-grid" style={{gridTemplateColumns:`repeat(${Math.min(product.sizes.length,5)},1fr)`}}>
              {product.sizes.map(s => {
                const stockQty = sizeStock(s);
                return (
                  <button
                    key={s}
                    className={`size-btn ${size===s?"selected":""} ${stockQty===0?"disabled":""}`}
                    onClick={() => {
                      if (stockQty > 0) {
                        setSize(s);
                        setQty(q => Math.min(q, stockQty));
                      }
                    }}
                    disabled={stockQty === 0}
                  >
                    {s}
                    <span style={{display:"block",fontSize:"0.46rem",marginTop:"0.2rem",opacity:0.85}}>
                      {stockQty === 0 ? "SOLD" : `${stockQty} left`}
                    </span>
                  </button>
                );
              })}
            </div>

            {!isSoldOut ? (
              <>
                {/* QTY */}
                <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.2em",color:"var(--text-muted)",textTransform:"uppercase",marginBottom:"0.7rem",marginTop:"1.5rem"}}>Quantity</div>
                <div className="qty-control">
                  <button className="qty-btn" onClick={() => setQty(q => Math.max(1,q-1))}>−</button>
                  <span className="qty-num">{qty}</span>
                  <button className="qty-btn" onClick={() => setQty(q => Math.min(maxQty, q+1))}>+</button>
                </div>

                <button className="btn btn-green" style={{width:"100%",justifyContent:"center",padding:"1.1rem",fontSize:"0.65rem",marginTop:"1.5rem"}} disabled={!size} onClick={() => { if(size) addToCart({ id:product.id, name:product.name, price:product.price, size, color, qty, image:activeSrc }); }}>
                  {size ? "Add to Bag →" : "Select a Size"}
                </button>
              </>
            ) : (
              <div style={{marginTop:"1.5rem",padding:"1.2rem",border:"1px solid var(--crimson)",background:"rgba(247,0,0,0.08)"}}>
                <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.62rem",letterSpacing:"0.18em",color:"#ff7878",marginBottom:"0.5rem"}}>
                  CURRENTLY SOLD OUT — JOIN RESTOCK LIST
                </div>
                <p style={{fontSize:"0.84rem",color:"var(--text-muted)",marginBottom:"0.9rem",lineHeight:1.5}}>
                  Drop your email to be notified first when {product.name} restocks.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setWaitBusy(true);
                    setWaitStatus("");
                    try {
                      let r = null;
                      try {
                        const res = await fetch("/api/newsletter", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ email: waitEmail, source: `restock:${product.id}` }),
                        });
                        r = await res.json();
                      } catch {
                        r = await subscribeToNewsletter(waitEmail, `restock:${product.id}`);
                      }
                      if (r?.ok) {
                        setWaitEmail("");
                        setWaitStatus("Added to restock waitlist ✦");
                      } else {
                        setWaitStatus(r?.error || "Enter a valid email address.");
                      }
                    } finally {
                      setWaitBusy(false);
                    }
                  }}
                  style={{display:"flex",gap:"0.5rem",flexWrap:"wrap"}}
                >
                  <input
                    className="form-input"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={waitEmail}
                    onChange={e => setWaitEmail(e.target.value)}
                    style={{flex:"1 1 200px"}}
                  />
                  <button type="submit" className="btn btn-acid" disabled={waitBusy}>
                    {waitBusy ? "Saving..." : "Notify Me →"}
                  </button>
                </form>
                {waitStatus && (
                  <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",color:"var(--acid)",marginTop:"0.6rem"}}>
                    {waitStatus}
                  </div>
                )}
              </div>
            )}

            {/* INFO */}
            <div style={{marginTop:"2rem",padding:"1.2rem",background:"var(--grey)",border:"1px solid var(--grey3)"}}>
              <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.2em",color:"var(--green-bright)",marginBottom:"0.7rem"}}>DELIVERY & RETURNS</div>
              <p style={{fontSize:"0.85rem",color:"var(--text-muted)",lineHeight:1.6,marginBottom:"0.8rem"}}>
                🚚 Nationwide delivery within 5–7 working days (2–5 days in Lagos).<br/>
                💳 All payments securely processed via Bachs.<br/>
                ↩️ 7-day exchanges & returns on unworn items with tags intact.
              </p>
              <div style={{display:"flex",gap:"1rem",flexWrap:"wrap"}}>
                <button onClick={() => openSupport("shipping")} style={{background:"none",border:"none",color:"var(--green-bright)",fontFamily:"'Space Mono',monospace",fontSize:"0.56rem",letterSpacing:"0.1em",textDecoration:"underline",cursor:"pointer",padding:0}}>
                  Delivery Rates
                </button>
                <button onClick={() => openSupport("returns")} style={{background:"none",border:"none",color:"var(--green-bright)",fontFamily:"'Space Mono',monospace",fontSize:"0.56rem",letterSpacing:"0.1em",textDecoration:"underline",cursor:"pointer",padding:0}}>
                  Return Policy
                </button>
                <button onClick={() => openSupport("care")} style={{background:"none",border:"none",color:"var(--green-bright)",fontFamily:"'Space Mono',monospace",fontSize:"0.56rem",letterSpacing:"0.1em",textDecoration:"underline",cursor:"pointer",padding:0}}>
                  Care Guide
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CHECKOUT PAGE (BACHS INTEGRATED) ─────────────────────────────────────────
function CheckoutPage({ cart, clearCart, setCart, setPage, setReturnOrder, onOrderComplete, onTrackOrder }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ firstName:"", lastName:"", email:"", phone:"", address:"", city:"", state:"", lga:"" });
  const [payMethod, setPayMethod] = useState("bachs");
  const [referralCode, setReferralCode] = useState("");
  const [referralStatus, setReferralStatus] = useState(null);
  const [referralData, setReferralData] = useState(null);
  const [checkingRef, setCheckingRef] = useState(false);
  const [note, setNote] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedRef, setConfirmedRef] = useState("");

  const f = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const itemsText = cart.map(item => `${item.name} (${item.size}${item.color ? `, ${item.color}` : ""}) ×${item.qty}`).join(', ');
  const selectedZone = DELIVERY_ZONES.find(z => z.name === form.lga);
  const shipping = selectedZone ? selectedZone.price : 0;
  const discount = referralStatus === "valid" ? Math.round(subtotal * 0.05) : 0;
  const finalTotal = subtotal + shipping - discount;
  const formComplete = form.firstName && form.lastName && form.email && form.phone && form.address && form.lga;

  const checkReferral = async () => {
    if (!referralCode.trim()) return;
    setCheckingRef(true);
    const data = await validateReferralCode(referralCode.trim());
    if (data) { setReferralStatus("valid"); setReferralData(data); }
    else setReferralStatus("invalid");
    setCheckingRef(false);
  };

  // ---- BACHS PAYMENT HANDLER ----
  const loadBachsSdk = () => {
    if (window.Bachs) return Promise.resolve(window.Bachs);
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src="https://checkout.bachs.io/bachs.js"]');
      if (existing) {
        existing.remove();
      }
      const script = document.createElement("script");
      script.src = "https://checkout.bachs.io/bachs.js";
      script.onload = () => {
        if (window.Bachs) resolve(window.Bachs);
        else reject(new Error("Bachs SDK loaded without window.Bachs"));
      };
      script.onerror = () => reject(new Error("Failed to load Bachs SDK"));
      document.head.appendChild(script);
    });
  };

  const handleBachsPayment = async () => {
    setIsProcessing(true);

    try {
      const bachs = await loadBachsSdk();
      if (!bachs) {
        throw new Error("Payment SDK not loaded. Please refresh the page.");
      }

      const orderData = {
        customer_name: `${form.firstName} ${form.lastName}`,
        customer_email: form.email,
        customer_phone: form.phone,
        customer_address: `${form.address}, ${form.city}, ${form.state} — ${form.lga} (5-7 Working Days Delivery)`,
        items: cart,
        items_text: itemsText,
        total: finalTotal,
        payment_ref: null,
        status: "pending",
        referral_code: referralCode,
        referral_status: referralStatus,
        note,
      };

      const res = await fetch(CONFIG.BACHS_CREATE_CHECKOUT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: { email: form.email, name: `${form.firstName} ${form.lastName}` },
          items: cart,
          total: finalTotal,
          metadata: orderData,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || "Failed to create checkout session");
      }

      const { checkout_url } = await res.json();
      if (!checkout_url) {
        throw new Error("No checkout URL returned");
      }

      const checkoutOrigin = new URL(checkout_url).origin;

      bachs.Initialize({
        baseUrl: checkoutOrigin,
        onEvent: (event) => {
          switch (event.type) {
            case "checkout.completed":
              // Webhook handles order fulfilment, stock decrement, and referral rewards
              try {
                localStorage.setItem("otg_last_order", JSON.stringify({ ref: "", email: form.email }));
              } catch {}
              onOrderComplete?.(cart);
              setIsProcessing(false);
              setCart([]);
              setStep(3);
              break;
            case "checkout.failed":
              setIsProcessing(false);
              alert("Payment failed. Please try again.");
              break;
            case "checkout.closed":
              setIsProcessing(false);
              break;
            case "checkout.error":
              setIsProcessing(false);
              console.error("Bachs error:", event.data?.message);
              alert(event.data?.message || "Could not open payment modal. Please try again.");
              break;
            default:
              break;
          }
        },
      });

      await bachs.Checkout.open({ checkoutUrl: checkout_url });
    } catch (err) {
      console.error("Bachs payment error:", err);
      setIsProcessing(false);
      alert(err?.message || "Could not initiate payment. Please try again.");
    }
  };

  const handleCOD = async () => {
    setIsProcessing(true);
    try {
      const ref = `OTG-COD-${Date.now()}`;
      await processOrder({
        customer_name: `${form.firstName} ${form.lastName}`,
        customer_email: form.email,
        customer_phone: form.phone,
        customer_address: `${form.address}, ${form.city}, ${form.state} — ${form.lga} (5-7 Working Days Delivery)`,
        items: cart, items_text: itemsText,
        total: finalTotal, payment_ref: ref, status: "cash_on_delivery",
        referral_code: referralCode, referral_status: referralStatus, note
      });
      await decrementStock(cart);
      if (referralCode && referralStatus === "valid") {
        await applyReferralReward(referralCode, finalTotal, form.email, ref);
      }
      try {
        localStorage.setItem("otg_last_order", JSON.stringify({ ref, email: form.email }));
      } catch {}
      onOrderComplete?.(cart);
      setConfirmedRef(ref);
      setCart([]);
      setStep(3);
    } finally {
      setIsProcessing(false);
    }
  };

  if (step === 3) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: "2rem", textAlign: "center", background: "var(--black)" }}>
        <div style={{ maxWidth: "500px", width: "100%", padding: "2.5rem", background: "var(--grey)", border: "1px solid var(--grey3)", borderRadius: "8px" }}>
          <div style={{ fontSize: "3rem", marginBottom: "1rem" }}>🎉</div>
          <h2 style={{ fontSize: "1.8rem", marginBottom: "0.5rem", color: "var(--white)" }}>Order Placed Successfully!</h2>
          {confirmedRef && (
            <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.7rem", color: "var(--acid)", marginBottom: "0.8rem" }}>
              REF: {confirmedRef}
            </div>
          )}
          <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            Thank you, <strong>{form.firstName}</strong>. We've received your order and will begin processing it shortly for delivery to <strong>{form.lga}</strong>.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
            <button
              className="btn btn-acid"
              onClick={() => onTrackOrder?.()}
              style={{ width: "100%", justifyContent: "center" }}
            >
              Track Order →
            </button>
            <button 
              className="btn btn-green"
              onClick={() => {
                clearCart();
                setPage("shop");
              }}
              style={{ width: "100%", justifyContent: "center" }}
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="checkout-page" style={{ textAlign: "center", paddingTop: "8rem", paddingBottom: "5rem" }}>
        <div className="empty-state">
          <div className="empty-state-icon">🛍</div>
          <p className="empty-state-text" style={{ marginBottom: "1.5rem" }}>Your bag is empty</p>
          <button className="btn btn-acid" onClick={() => setPage("shop")}>
            Browse Wardrobe →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <h1 style={{fontFamily:"'Boogaloo',cursive",fontSize:"2.5rem",marginBottom:"0.5rem"}}>Checkout</h1>
      <div className="stepper">
        {["Shipping","Payment","Done"].map((s,i) => (
          <div key={s} className={`step ${step-1===i?"active":step-1>i?"done":""}`}>{s}</div>
        ))}
      </div>

      <div className="checkout-grid">
        <div>
          {step === 1 && (
            <div className="checkout-card fade-up">
              <div className="checkout-card-title">Shipping Info</div>
              <div className="form-row">
                <div className="form-group"><label className="form-label">First Name</label><input className="form-input" value={form.firstName} onChange={f("firstName")} placeholder="John" /></div>
                <div className="form-group"><label className="form-label">Last Name</label><input className="form-input" value={form.lastName} onChange={f("lastName")} placeholder="Doe" /></div>
              </div>
              <div className="form-group"><label className="form-label">Email</label><input className="form-input" type="email" value={form.email} onChange={f("email")} placeholder="your@email.com" /></div>
              <div className="form-group"><label className="form-label">Phone</label><input className="form-input" value={form.phone} onChange={f("phone")} placeholder="+234 800 000 0000" /></div>
              <div className="form-group"><label className="form-label">Delivery Address</label><input className="form-input" value={form.address} onChange={f("address")} placeholder="House number, Street" /></div>
              <div className="form-row">
                <div className="form-group"><label className="form-label">City</label><input className="form-input" value={form.city} onChange={f("city")} placeholder="Lagos" /></div>
                <div className="form-group"><label className="form-label">State</label><input className="form-input" value={form.state} onChange={f("state")} placeholder="Lagos State" /></div>
              </div>
              <div className="form-group">
                <label className="form-label">Delivery Zone (LGA / Area)</label>
                <select className="form-select" value={form.lga} onChange={f("lga")}>
                  <option value="">Select your zone</option>
                  {DELIVERY_ZONES.map(z => (
                    <option key={z.name} value={z.name}>{z.name} — {fmt(z.price)}</option>
                  ))}
                </select>
              </div>
              {selectedZone && (
                <div style={{padding:"1rem",background:"rgba(26,107,58,0.1)",border:"1px solid rgba(26,107,58,0.3)",marginBottom:"1.2rem",borderRadius:"4px"}}>
                  <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",letterSpacing:"0.15em",color:"var(--green-bright)",marginBottom:"0.3rem"}}>DELIVERY FEE & TIMELINE</div>
                  <div style={{fontSize:"0.85rem",color:"var(--white)",lineHeight:1.5}}>
                    🚚 {selectedZone.name}: <strong>{fmt(selectedZone.price)}</strong> (5–7 working days)
                  </div>
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Order Note (optional)</label>
                <input className="form-input" value={note} onChange={e => setNote(e.target.value)} placeholder="Special instructions..." />
              </div>
              <button className="btn btn-green" style={{width:"100%",justifyContent:"center",padding:"1rem"}} disabled={!formComplete} onClick={() => setStep(2)}>
                Continue to Payment →
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="checkout-card fade-up">
              <div className="checkout-card-title">Payment Method</div>
              {[{key:"bachs",label:"Pay with Bachs",sub:"Card · Bank Transfer · USSD · QR"},{key:"cash",label:"Cash on Delivery",sub:"Pay when your order arrives"}].map(m => (
                <div key={m.key} className={`pay-option ${payMethod===m.key?"selected":""}`} onClick={() => setPayMethod(m.key)}>
                  <div className="pay-option-radio" />
                  <div>
                    <div style={{fontWeight:700,marginBottom:"0.2rem"}}>{m.label}</div>
                    <div style={{fontSize:"0.8rem",color:"var(--text-muted)",fontFamily:"'Space Mono',monospace"}}>{m.sub}</div>
                  </div>
                </div>
              ))}

              <div style={{marginTop:"1.5rem",paddingTop:"1.5rem",borderTop:"1px solid var(--grey3)"}}>
                <div className="form-label" style={{marginBottom:"0.7rem",display:"block"}}>Referral Code (optional)</div>
                <div className="referral-input-row">
                  <input className="form-input" style={{flex:1}} placeholder="e.g. JOEL10" value={referralCode} onChange={e => { setReferralCode(e.target.value.toUpperCase()); setReferralStatus(null); }} />
                  <button className="btn btn-outline" style={{fontSize:"0.6rem",whiteSpace:"nowrap"}} onClick={checkReferral} disabled={checkingRef}>
                    {checkingRef ? "..." : "Apply"}
                  </button>
                </div>
                {referralStatus === "valid" && <p className="referral-status" style={{color:"var(--green-bright)"}}>✓ Code valid! 5% discount applied → saving {fmt(discount)}</p>}
                {referralStatus === "invalid" && <p className="referral-status" style={{color:"#e55"}}>✗ Code not found. Check and try again.</p>}
              </div>

              <div style={{display:"flex",gap:"1rem",marginTop:"1.5rem"}}>
                <button className="btn btn-outline" style={{flex:"0 0 auto",fontSize:"0.6rem"}} onClick={() => setStep(1)}>← Back</button>
                <button 
                  className="btn btn-green" 
                  style={{flex:1,justifyContent:"center",padding:"1rem"}} 
                  onClick={payMethod === "bachs" ? handleBachsPayment : handleCOD}
                  disabled={isProcessing}
                >
                  {isProcessing ? "Processing..." : payMethod === "bachs" ? "Pay Now →" : "Place Order →"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ORDER SUMMARY */}
        <div>
          <div className="checkout-card" style={{position:"sticky",top:"80px"}}>
            <div className="checkout-card-title">Order Summary</div>
            {cart.map((item, i) => (
              <div key={i} className="order-summary-item">
                <span style={{flex:1}}>{item.name} <span style={{color:"var(--text-muted)",fontSize:"0.8rem"}}>×{item.qty} ({item.size}{item.color ? `, ${item.color}` : ""})</span></span>
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.8rem"}}>{fmt(item.price * item.qty)}</span>
              </div>
            ))}
            <div style={{marginTop:"1rem",paddingTop:"1rem",borderTop:"1px solid var(--grey3)"}}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:"0.85rem",marginBottom:"0.5rem",color:"var(--text-muted)"}}>
                <span>Subtotal</span><span style={{fontFamily:"'Space Mono',monospace"}}>{fmt(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div style={{display:"flex",justifyContent:"space-between",fontSize:"0.85rem",marginBottom:"0.5rem",color:"var(--green-bright)"}}>
                  <span>Referral Discount</span><span style={{fontFamily:"'Space Mono',monospace"}}>−{fmt(discount)}</span>
                </div>
              )}
              <div style={{display:"flex",justifyContent:"space-between",fontSize:"0.85rem",marginBottom:"0.5rem",color:"var(--text-muted)"}}>
                <span>Delivery ({form.lga || "Select area"})</span>
                <span style={{fontFamily:"'Space Mono',monospace",color:"var(--green-bright)"}}>
                  {shipping > 0 ? fmt(shipping) : "₦0"}
                </span>
              </div>
            </div>
            <div className="order-summary-total">
              <span>Total</span>
              <span style={{color:"var(--green-bright)",fontSize:"1.1rem"}}>{fmt(finalTotal)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CREATORS & ADMIN INVENTORY PORTAL ────────────────────────────────────────
function CreatorsPage({ setPage, stockMap, onUpdateStock }) {
  const [pwInput, setPwInput] = useState("");
  const [pwOk, setPwOk] = useState(false);
  const [pwError, setPwError] = useState("");
  const [portalTab, setPortalTab] = useState("creators");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginCode, setLoginCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [loginError, setLoginError] = useState("");
  const [modal, setModal] = useState(null);
  const [wMethod, setWMethod] = useState("bank");
  const [wDetails, setWDetails] = useState("");
  const [productNote, setProductNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [savingInvId, setSavingInvId] = useState("");
  const [draftStock, setDraftStock] = useState({});

  useEffect(() => {
    const init = {};
    PRODUCTS.forEach((p) => {
      init[p.id] = getProductStockSummary(p, stockMap).perSize;
    });
    setDraftStock(init);
  }, [stockMap]);

  const checkPassword = () => {
    if (pwInput === CONFIG.CREATORS_PASSWORD) { setPwOk(true); setPwError(""); }
    else setPwError("Incorrect password. Contact OTG on WhatsApp for access.");
  };

  const handleLogin = async () => {
    if (!loginCode.trim() || !loginEmail.trim()) { setLoginError("Enter both email and promo code."); return; }
    setLoading(true); setLoginError("");
    const result = await fetchInfluencerData(loginCode.trim());
    if (result) {
      const ownerEmail = result.profile?.owner_email || "";
      if (ownerEmail && ownerEmail.toLowerCase() !== loginEmail.trim().toLowerCase()) { setLoginError("Email doesn't match this code."); setLoading(false); return; }
      setData(result);
    } else { setLoginError("Code not found. Check and try again."); }
    setLoading(false);
  };

  const handleWithdraw = async () => {
    if (!wDetails.trim()) { alert("Enter your payment details."); return; }
    setSubmitting(true);
    const ok = await submitWithdrawalRequest(data.profile.owner_email, data.profile.code, data.credit?.credit || 0, wMethod, wDetails);
    setSubmitting(false);
    if (ok) { setSuccessMsg("✦ Withdrawal request submitted! OTG will process within 48 hours."); setModal(null); }
    else alert("Something went wrong. Contact OTG on WhatsApp.");
  };

  const handleRedeem = async () => {
    if (!productNote.trim()) { alert("Describe what you'd like to redeem."); return; }
    setSubmitting(true);
    const ok = await submitRedemptionRequest(data.profile.owner_email, data.profile.code, data.credit?.credit || 0, productNote);
    setSubmitting(false);
    if (ok) { setSuccessMsg("✦ Redemption request submitted! OTG will reach out within 48 hours."); setModal(null); }
    else alert("Something went wrong. Contact OTG on WhatsApp.");
  };

  if (!pwOk) return (
    <div className="creators-page" style={{display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div className="creators-login">
        <div style={{textAlign:"center",marginBottom:"2.5rem"}}>
          <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.4em",color:"var(--green-bright)",marginBottom:"0.8rem"}}>CREATORS PORTAL</div>
          <h1 style={{fontFamily:"'Boogaloo',cursive",fontSize:"clamp(3rem,10vw,5rem)",lineHeight:1}}>OTG<br/><span style={{color:"var(--green-bright)"}}>CREATORS</span></h1>
        </div>
        <div className="checkout-card">
          <div className="form-group">
            <label className="form-label">Portal Password</label>
            <input className="form-input" type="password" placeholder="Enter password" value={pwInput} onChange={e => { setPwInput(e.target.value); setPwError(""); }} onKeyDown={e => e.key==="Enter" && checkPassword()} />
          </div>
          {pwError && <p style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",color:"#e55",marginBottom:"1rem"}}>✗ {pwError}</p>}
          <button className="btn btn-green" style={{width:"100%",justifyContent:"center",padding:"1rem"}} onClick={checkPassword}>
            Enter →
          </button>
        </div>
        <p style={{textAlign:"center",marginTop:"1.5rem",fontFamily:"'Space Mono',monospace",fontSize:"0.55rem",color:"#444"}}>
          No access? <span style={{color:"var(--green-bright)",cursor:"pointer"}} onClick={() => window.open("https://wa.me/2348136437912?text=Hi+OTG%2C+I+want+to+become+a+creator","_blank")}>Contact OTG →</span>
        </p>
      </div>
    </div>
  );

  if (!data) return (
    <div className="creators-page" style={{paddingBottom:"4rem"}}>
      <div style={{maxWidth:"760px",margin:"0 auto",padding:"2rem 2rem 0",display:"flex",gap:"0.6rem",justifyContent:"center"}}>
        <button className={`size-btn ${portalTab==="creators"?"selected":""}`} style={{width:"auto",padding:"0.6rem 1.2rem"}} onClick={() => setPortalTab("creators")}>
          Creator Earnings
        </button>
        <button className={`size-btn ${portalTab==="stock"?"selected":""}`} style={{width:"auto",padding:"0.6rem 1.2rem"}} onClick={() => setPortalTab("stock")}>
          Stock &amp; Sold Out (Admin)
        </button>
      </div>

      {portalTab === "stock" ? (
        <div className="creators-dashboard" style={{paddingTop:"2rem"}}>
          <div style={{marginBottom:"1.5rem"}}>
            <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.3em",color:"var(--acid)",marginBottom:"0.4rem"}}>OTG INVENTORY CONTROL</div>
            <h1 style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:"2rem",textTransform:"uppercase"}}>Manage Stock &amp; Sold Out</h1>
            <p style={{color:"var(--text-muted)",fontSize:"0.88rem",marginTop:"0.4rem"}}>
              Set any size to 0 to mark that size SOLD, or click Mark Sold Out (0 All) to trigger Sold Out &amp; Restock Waitlist across the store.
            </p>
          </div>
          {PRODUCTS.map((p) => {
            const curSizes = draftStock[p.id] || { ...DEFAULT_SIZE_STOCK_MAP };
            const total = Object.values(curSizes).reduce((s, n) => s + (Number(n) || 0), 0);
            const saveForProduct = async (nextMap) => {
              setSavingInvId(p.id);
              await onUpdateStock(p.id, nextMap);
              setSavingInvId("");
            };
            return (
              <div key={p.id} className="checkout-card" style={{marginBottom:"1.2rem"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"0.8rem",marginBottom:"1rem"}}>
                  <div>
                    <div style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:"1.15rem",textTransform:"uppercase",color:"var(--acid)"}}>
                      {p.name}
                    </div>
                    <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.62rem",color: total===0 ? "#ff6b6b" : "var(--text-muted)"}}>
                      {total === 0 ? "STATUS: SOLD OUT (0 PCS)" : `TOTAL IN STOCK: ${total} PCS`}
                    </div>
                  </div>
                  <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap"}}>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{padding:"0.55rem 0.9rem",fontSize:"0.55rem",borderColor:"var(--crimson)",color:"#ff7878"}}
                      disabled={savingInvId === p.id}
                      onClick={() => {
                        const zeros = {};
                        (p.sizes || ["S","M","L","XL","XXL"]).forEach(s => { zeros[s] = 0; });
                        setDraftStock(prev => ({ ...prev, [p.id]: zeros }));
                        saveForProduct(zeros);
                      }}
                    >
                      Mark Sold Out (0 All)
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{padding:"0.55rem 0.9rem",fontSize:"0.55rem"}}
                      disabled={savingInvId === p.id}
                      onClick={() => {
                        const def = { ...DEFAULT_SIZE_STOCK_MAP };
                        setDraftStock(prev => ({ ...prev, [p.id]: def }));
                        saveForProduct(def);
                      }}
                    >
                      Reset (3 / 10 / 7 / 2 / 1)
                    </button>
                  </div>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"repeat(5, minmax(0, 1fr))",gap:"0.6rem",marginBottom:"1rem"}}>
                  {(p.sizes || ["S","M","L","XL","XXL"]).map((sz) => (
                    <div key={sz} className="form-group" style={{marginBottom:0}}>
                      <label className="form-label">{sz}</label>
                      <input
                        className="form-input"
                        type="number"
                        min="0"
                        value={curSizes[sz] ?? 0}
                        onChange={(e) => {
                          const val = Math.max(0, parseInt(e.target.value || "0", 10) || 0);
                          setDraftStock(prev => ({
                            ...prev,
                            [p.id]: { ...curSizes, [sz]: val },
                          }));
                        }}
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-acid"
                  style={{padding:"0.7rem 1.3rem",fontSize:"0.58rem"}}
                  disabled={savingInvId === p.id}
                  onClick={() => saveForProduct(curSizes)}
                >
                  {savingInvId === p.id ? "Saving..." : `Save ${p.name} Stock →`}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={{display:"flex",alignItems:"center",justifyContent:"center"}}>
          <div className="creators-login">
            <div style={{textAlign:"center",marginBottom:"2.5rem"}}>
              <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.4em",color:"var(--green-bright)",marginBottom:"0.8rem"}}>YOUR DASHBOARD</div>
              <h1 style={{fontFamily:"'Boogaloo',cursive",fontSize:"clamp(2.5rem,8vw,4rem)",lineHeight:1}}>YOUR<br/><span style={{color:"var(--green-bright)"}}>EARNINGS</span></h1>
            </div>
            <div className="checkout-card">
              <div className="form-group"><label className="form-label">Your Email</label><input className="form-input" type="email" placeholder="your@email.com" value={loginEmail} onChange={e => { setLoginEmail(e.target.value); setLoginError(""); }} /></div>
              <div className="form-group"><label className="form-label">Your Promo Code</label><input className="form-input" placeholder="e.g. JOEL10" style={{textTransform:"uppercase",letterSpacing:"0.2em"}} value={loginCode} onChange={e => { setLoginCode(e.target.value.toUpperCase()); setLoginError(""); }} onKeyDown={e => e.key==="Enter" && handleLogin()} /></div>
              {loginError && <p style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",color:"#e55",marginBottom:"1rem"}}>✗ {loginError}</p>}
              <button className="btn btn-green" style={{width:"100%",justifyContent:"center",padding:"1rem"}} onClick={handleLogin} disabled={loading}>
                {loading ? "Checking..." : "Access Dashboard →"}
              </button>
            </div>
            <div style={{marginTop:"1.5rem",padding:"1rem",background:"rgba(26,107,58,0.08)",border:"1px solid rgba(26,107,58,0.2)",borderLeft:"3px solid var(--green-bright)"}}>
              <p style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",color:"#888",lineHeight:1.8}}>
                <span style={{color:"var(--green-bright)",display:"block",marginBottom:"0.4rem"}}>HOW IT WORKS</span>
                Your code → buyer gets <strong style={{color:"var(--white)"}}>5% off</strong>, you earn <strong style={{color:"var(--white)"}}>7% commission</strong>. When balance hits 35% of total earned, withdraw or redeem for OTG clothing.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const credit = data.credit?.credit || 0;
  const totalEarned = data.credit?.total_earned || 0;
  const UNLOCK_THRESHOLD = totalEarned > 0 ? totalEarned * 0.35 : Infinity;
  const unlocked = totalEarned > 0 && credit >= UNLOCK_THRESHOLD;
  const progressPct = totalEarned > 0 ? Math.min(100, Math.round((credit / UNLOCK_THRESHOLD) * 100)) : 0;
  const uses = data.uses || [];

  return (
    <div className="creators-page">
      {modal === "withdraw" && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header">
              <span className="modal-title">WITHDRAW</span>
              <button className="modal-close" onClick={() => setModal(null)}>✕</button>
            </div>
            <p style={{fontFamily:"'Space Mono',monospace",fontSize:"0.65rem",color:"var(--green-bright)",marginBottom:"1.5rem"}}>AVAILABLE: {fmt(credit)}</p>
            <div className="form-group">
              <label className="form-label">Payment Method</label>
              <select className="form-select" value={wMethod} onChange={e => setWMethod(e.target.value)}>
                {["bank","opay","palmpay"].map(m => <option key={m} value={m}>{m.charAt(0).toUpperCase()+m.slice(1)}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Account Details</label>
              <input className="form-input" placeholder="Account number · Bank name · Name" value={wDetails} onChange={e => setWDetails(e.target.value)} />
            </div>
            <button className="btn btn-green" style={{width:"100%",justifyContent:"center",padding:"1rem"}} onClick={handleWithdraw} disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Request →"}
            </button>
          </div>
        </div>
      )}
      {modal === "redeem" && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header">
              <span className="modal-title">REDEEM</span>
              <button className="modal-close" onClick={() => setModal(null)}>✕</button>
            </div>
            <p style={{fontFamily:"'Space Mono',monospace",fontSize:"0.65rem",color:"var(--green-bright)",marginBottom:"1.5rem"}}>CREDIT: {fmt(credit)}</p>
            <div className="form-group">
              <label className="form-label">What would you like?</label>
              <input className="form-input" placeholder="e.g. Heart Tee in L, Black" value={productNote} onChange={e => setProductNote(e.target.value)} />
            </div>
            <button className="btn btn-green" style={{width:"100%",justifyContent:"center",padding:"1rem"}} onClick={handleRedeem} disabled={submitting}>
              {submitting ? "Submitting..." : "Submit Request →"}
            </button>
          </div>
        </div>
      )}

      <div className="creators-dashboard" style={{paddingTop:"5rem"}}>
        <div style={{marginBottom:"2rem"}}>
          <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.3em",color:"var(--green-bright)",marginBottom:"0.5rem"}}>WELCOME BACK</div>
          <h1 style={{fontFamily:"'Boogaloo',cursive",fontSize:"2.5rem"}}>{data.profile.owner_email?.split("@")[0]?.toUpperCase()} <span style={{color:"var(--green-bright)"}}>✦</span></h1>
          <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.7rem",color:"var(--text-muted)",marginTop:"0.3rem"}}>Code: {data.profile.code}</div>
        </div>

        {successMsg && (
          <div style={{background:"rgba(26,107,58,0.15)",border:"1px solid var(--green)",padding:"1rem",marginBottom:"1.5rem",fontFamily:"'Space Mono',monospace",fontSize:"0.65rem",color:"var(--green-bright)"}}>
            {successMsg}
          </div>
        )}

        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"1rem",marginBottom:"2rem"}}>
          <div className="stat-card"><div className="stat-value">{fmt(credit)}</div><div className="stat-label">AVAILABLE BALANCE</div></div>
          <div className="stat-card"><div className="stat-value">{fmt(totalEarned)}</div><div className="stat-label">TOTAL EARNED</div></div>
          <div className="stat-card"><div className="stat-value">{uses.length}</div><div className="stat-label">TOTAL REFERRALS</div></div>
        </div>

        <div className="checkout-card" style={{marginBottom:"1.5rem"}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:"0.8rem"}}>
            <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",color:"var(--text-muted)"}}>UNLOCK PROGRESS</span>
            <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",color: unlocked?"var(--green-bright)":"var(--gold)"}}>{progressPct}%</span>
          </div>
          <div style={{background:"var(--grey3)",height:"6px",borderRadius:"3px",overflow:"hidden"}}>
            <div style={{height:"100%",width:`${progressPct}%`,background: unlocked?"var(--green-bright)":"var(--gold)",transition:"width 0.5s"}} />
          </div>
          {unlocked ? (
            <p style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",color:"var(--green-bright)",marginTop:"0.8rem"}}>✦ Unlocked! You can withdraw or redeem now.</p>
          ) : (
            <p style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",color:"var(--text-muted)",marginTop:"0.8rem"}}>
              Earn {fmt(UNLOCK_THRESHOLD - credit)} more to unlock withdrawals
            </p>
          )}
          <div style={{display:"flex",gap:"1rem",marginTop:"1.2rem"}}>
            <button className="btn btn-green" style={{flex:1,justifyContent:"center",padding:"0.8rem",fontSize:"0.58rem"}} disabled={!unlocked} onClick={() => setModal("withdraw")}>
              Withdraw Cash
            </button>
            <button className="btn btn-outline" style={{flex:1,justifyContent:"center",padding:"0.8rem",fontSize:"0.58rem"}} disabled={!unlocked} onClick={() => setModal("redeem")}>
              Redeem Product
            </button>
          </div>
        </div>

        {uses.length > 0 && (
          <div className="checkout-card">
            <div className="checkout-card-title">Recent Referrals</div>
            {uses.map((u, i) => (
              <div key={i} className="order-summary-item">
                <span style={{color:"var(--text-muted)",fontSize:"0.8rem"}}>{new Date(u.used_at).toLocaleDateString()}</span>
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.75rem"}}>{fmt(u.order_total)}</span>
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.75rem",color:"var(--green-bright)"}}>+{fmt(u.referrer_credit)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── INSTAGRAM / SOCIAL PAGE ─────────────────────────────────────────────────
function InstagramPage({ setPage }) {
  const posts = [
    { img: "/hero-poster.jpg", caption: "OTG Summer Drop · Lagos Editorial", tag: "@ontogod.xyz" },
    { img: "/products-ready/otg-liberty-jersey-black-green-front.jpg", caption: "OTG Liberty Jersey — Black / Green", tag: "₦33,528" },
    { img: "/products-ready/otg-liberty-jersey-pink-front.jpg", caption: "OTG Liberty Jersey — Pink / White", tag: "DROP 01" },
    { img: "/products-ready/otg-liberty-jersey-purple-back.jpg", caption: "OTG Liberty Jersey — 001 Back Print", tag: "LIMITED · 23 PCS" },
    { img: "/products-ready/otg-nocturne-black-back.jpg", caption: "OTG Nocturne — Black & White", tag: "₦20,000" },
    { img: "/products-ready/otg-plain-tee-purple-front.jpg", caption: "OTG Plain Tee — 8 Colourways", tag: "₦15,000" },
  ];

  return (
    <div style={{paddingTop:"86px",background:"var(--black)",minHeight:"100vh"}}>
      <div style={{background:"linear-gradient(135deg, var(--green-dim) 0%, var(--black) 100%)",padding:"4.5rem 2rem",borderBottom:"1px solid var(--grey3)"}}>
        <div style={{maxWidth:"1100px",margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between",gap:"2rem",flexWrap:"wrap"}}>
          <div style={{display:"flex",alignItems:"center",gap:"1.5rem",flexWrap:"wrap"}}>
            <div style={{width:"84px",height:"84px",borderRadius:"50%",border:"2px solid var(--green-bright)",background:"var(--grey)",display:"flex",alignItems:"center",justifyContent:"center",padding:"0.7rem"}}>
              <img src="/otg-logo-green.png" alt="OTG" style={{width:"100%",height:"100%",objectFit:"contain"}} />
            </div>
            <div>
              <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.35em",color:"var(--green-bright)",marginBottom:"0.4rem"}}>OFFICIAL INSTAGRAM</div>
              <h1 style={{fontFamily:"'Boogaloo',cursive",fontSize:"clamp(2.2rem,5vw,3.4rem)",lineHeight:1,marginBottom:"0.4rem"}}>@ontogod.xyz</h1>
              <p style={{color:"var(--text-muted)",fontSize:"0.95rem"}}>Wear the Truth. Live the Culture. · Lagos, Nigeria 🇳🇬</p>
            </div>
          </div>
          <div style={{display:"flex",gap:"0.8rem",flexWrap:"wrap"}}>
            <a className="btn btn-green" href="https://instagram.com/ontogod.xyz" target="_blank" rel="noopener noreferrer">
              Follow on Instagram →
            </a>
            <button className="btn btn-outline" onClick={() => setPage("shop")}>
              Shop the Drop
            </button>
          </div>
        </div>
      </div>

      <div className="section" style={{maxWidth:"1100px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:"2rem",flexWrap:"wrap",gap:"1rem"}}>
          <div>
            <div className="section-eyebrow">Lookbook & Feed</div>
            <h2 className="section-title" style={{marginBottom:0}}>On The Gram</h2>
          </div>
          <a className="btn btn-outline" style={{fontSize:"0.58rem"}} href="https://instagram.com/ontogod.xyz" target="_blank" rel="noopener noreferrer">
            Open @ontogod.xyz ↗
          </a>
        </div>

        <div className="ig-grid">
          {posts.map((post, idx) => (
            <a
              key={idx}
              className="ig-card"
              href="https://instagram.com/ontogod.xyz"
              target="_blank"
              rel="noopener noreferrer"
              style={{textDecoration:"none",color:"var(--white)"}}
            >
              <img src={post.img} alt={post.caption} />
              <div className="ig-card-overlay">
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.55rem",letterSpacing:"0.2em",color:"var(--green-bright)"}}>{post.tag}</span>
                <span style={{fontSize:"0.9rem",fontWeight:700}}>{post.caption}</span>
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.55rem",color:"rgba(255,255,255,0.75)"}}>View on Instagram ↗</span>
              </div>
            </a>
          ))}
        </div>

        <div style={{marginTop:"3rem",padding:"2rem",background:"var(--grey)",border:"1px solid var(--grey3)",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:"1.5rem"}}>
          <div>
            <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.25em",color:"var(--green-bright)",marginBottom:"0.4rem"}}>TAG US IN YOUR FIT</div>
            <p style={{color:"var(--text-muted)",fontSize:"0.9rem"}}>Tag <strong style={{color:"var(--white)"}}>@ontogod.xyz</strong> on Instagram to get featured on our page.</p>
          </div>
          <div style={{display:"flex",gap:"0.8rem",flexWrap:"wrap"}}>
            <a className="btn btn-green" href="https://instagram.com/ontogod.xyz" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a className="btn btn-outline" href="https://twitter.com/ontogod.xyz" target="_blank" rel="noopener noreferrer">Twitter / X</a>
            <a className="btn btn-outline" href="https://wa.me/2348136437912" target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ABOUT PAGE ────────────────────────────────────────────────────────────────
function AboutPage() {
  return (
    <div style={{paddingTop:"64px",background:"var(--black)",minHeight:"100vh"}}>
      <div style={{background:"var(--green)",padding:"5rem 2rem",textAlign:"center"}}>
        <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.5em",color:"rgba(255,255,255,0.6)",marginBottom:"1rem"}}>EST. MMXXV · LAGOS, NIGERIA</div>
        <h1 style={{fontFamily:"'Boogaloo',cursive",fontSize:"clamp(3rem,10vw,7rem)",lineHeight:0.9,marginBottom:"1rem"}}>OUR<br/>STORY</h1>
      </div>
      <div style={{maxWidth:"700px",margin:"0 auto",padding:"5rem 2rem"}}>
        <p style={{fontFamily:"'Cormorant Garamond',serif",fontSize:"1.3rem",lineHeight:1.8,color:"rgba(245,245,245,0.85)",marginBottom:"2rem"}}>
          OTG — On To God — started in Lagos, Nigeria in 2025. We build streetwear for people who move with purpose. Every piece is a statement.
        </p>
        <p style={{color:"var(--text-muted)",lineHeight:1.8,marginBottom:"2rem"}}>
          We're not here to follow trends. We paint our culture — Nigerian, proud, moving forward. From Lagos to the world.
        </p>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"1.5rem",marginTop:"3rem"}}>
          {[["2025","Founded in Lagos"],["100%","Premium fabrics"],["✦","On To God"]].map(([v,l]) => (
            <div key={v} style={{textAlign:"center",padding:"2rem 1rem",background:"var(--grey)",border:"1px solid var(--grey3)"}}>
              <div style={{fontFamily:"'Boogaloo',cursive",fontSize:"2.5rem",color:"var(--green-bright)",marginBottom:"0.5rem"}}>{v}</div>
              <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",color:"var(--text-muted)",letterSpacing:"0.1em"}}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{marginTop:"3rem",display:"flex",gap:"1rem",flexWrap:"wrap"}}>
          <a className="btn btn-green" href="https://instagram.com/ontogod.xyz" target="_blank" rel="noopener noreferrer">Instagram →</a>
          <a className="btn btn-outline" href="https://wa.me/2348136437912" target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
        </div>
      </div>
    </div>
  );
}

// ── FOOTER (StreetSouk × SnugWrld) ────────────────────────────────────────────
function Footer({ setPage, onSizeGuide, onSupport, onNewsletter }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subStatus, setSubStatus] = useState("");

  const submitNewsletter = async (e) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      setSubStatus("Enter a valid email address.");
      return;
    }
    setSubmitting(true);
    setSubStatus("");
    try {
      const res = await onNewsletter(clean);
      if (res?.ok) {
        setEmail("");
        setSubStatus(`Locked in: ${clean} ✦`);
      } else {
        setSubStatus(res?.error || "Could not save email right now. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="newsletter-band">
        <div className="newsletter-inner">
          <div>
            <div className="section-eyebrow" style={{marginBottom:"0.4rem"}}>NEWSLETTER</div>
            <div style={{fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:"clamp(1.4rem,3vw,2.2rem)",textTransform:"uppercase",marginBottom:"0.4rem"}}>
              Stay In The OTG Loop.
            </div>
            <p style={{color:"var(--text-muted)",fontSize:"0.88rem"}}>Early access to 23-piece drops, Lagos pop-ups &amp; creator codes.</p>
          </div>
          <div style={{ maxWidth: "460px", width: "100%" }}>
            <form className="newsletter-form" onSubmit={submitNewsletter}>
              <input
                className="newsletter-input"
                type="email"
                placeholder="EMAIL ADDRESS"
                value={email}
                onChange={e => setEmail(e.target.value)}
                disabled={submitting}
              />
              <button type="submit" className="btn btn-acid" style={{padding:"0.85rem 1.4rem"}} disabled={submitting}>
                {submitting ? "Saving..." : "Join In"}
              </button>
            </form>
            {subStatus && (
              <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.6rem", color: "var(--acid)", marginTop: "0.6rem" }}>
                {subStatus}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mega-wordmark">
        <div className="mega-wordmark-text">
          <img src="/otg-logo-green.png" alt="OTG" style={{height:"0.8em",width:"auto"}} />
          <span>ON TO GOD</span>
        </div>
      </div>

      <footer className="footer">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">
              <img src="/otg-logo-green.png" alt="OTG Logo" />
              <div>OT<span>G</span></div>
            </div>
            <div className="footer-tagline">Wear the Truth. On To God.</div>
            <p style={{color:"var(--text-muted)",fontSize:"0.85rem",marginTop:"1rem",lineHeight:1.6}}>
              Lagos, Nigeria 🇳🇬 · Nationwide &amp; Lagos Dispatch<br/>Est. 2025.
            </p>
          </div>
          <div>
            <div className="footer-col-title">Shop</div>
            {["home","shop","instagram","about","creators"].map(p => (
              <span key={p} className="footer-link" onClick={() => setPage(p)}>
                {p === "creators" ? "Creators ✦" : p.charAt(0).toUpperCase()+p.slice(1)}
              </span>
            ))}
          </div>
          <div>
            <div className="footer-col-title">Connect</div>
            <a className="footer-link" href="https://instagram.com/ontogod.xyz" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a className="footer-link" href="https://twitter.com/ontogod.xyz" target="_blank" rel="noopener noreferrer">Twitter / X</a>
            <a className="footer-link" href="https://wa.me/2348136437912" target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a className="footer-link" href="mailto:otgttw.001@gmail.com" target="_blank" rel="noopener noreferrer">Email</a>
          </div>
          <div>
            <div className="footer-col-title">Support</div>
            <span className="footer-link" onClick={() => onSupport("track")}>Track Order</span>
            <span className="footer-link" onClick={() => onSupport("shipping")}>Shipping Info</span>
            <span className="footer-link" onClick={() => onSupport("returns")}>Returns & Exchanges</span>
            <span className="footer-link" onClick={() => onSupport("care")}>Garment Care</span>
            <span className="footer-link" onClick={onSizeGuide}>Size Guide</span>
            <span className="footer-link" onClick={() => onSupport("privacy")}>Privacy & Terms</span>
            <span className="footer-link" onClick={() => window.open("https://wa.me/2348136437912","_blank")}>Contact Us</span>
          </div>
        </div>

        <div className="footer-trust">
          <span>SECURE CHECKOUT VIA BACHS</span>
          <span>VISA · MASTERCARD · BANK TRANSFER · CASH ON DELIVERY · LAGOS EXPRESS</span>
        </div>

        <div className="footer-bottom">
          <span>© 2025–2026 OTG – ON TO GOD. ALL RIGHTS RESERVED.</span>
          <span>LAGOS, NIGERIA 🇳🇬</span>
        </div>
      </footer>
    </>
  );
}

// ── PASSWORD DROP GATE (BLACKSHEEP) ───────────────────────────────────────────
function PasswordGate({ onUnlock }) {
  const [pw, setPw] = useState("");
  const [pwErr, setPwErr] = useState("");
  const [showRequest, setShowRequest] = useState(false);
  const [reqEmail, setReqEmail] = useState("");
  const [reqName, setReqName] = useState("");
  const [reqHandle, setReqHandle] = useState("");
  const [sending, setSending] = useState(false);
  const [reqStatus, setReqStatus] = useState("");
  const [reqErr, setReqErr] = useState("");

  const mailtoHref =
    "mailto:otgttw.001@gmail.com" +
    "?subject=" +
    encodeURIComponent("OTG Site Access Password Request (ontogod.xyz)") +
    "&body=" +
    encodeURIComponent(
      "Hi OTG,\n\nI would like to request the password to access ontogod.xyz.\n\nName:\nInstagram / Phone:\n"
    );

  const handleEnter = (e) => {
    e.preventDefault();
    if (pw.trim().toUpperCase() === "BLACKSHEEP") {
      setPwErr("");
      onUnlock();
    } else {
      setPwErr("Incorrect password. Request access by email below.");
    }
  };

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setReqErr("");
    setReqStatus("");
    try {
      let res = null;
      try {
        const r = await fetch("/api/request-access", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: reqEmail, name: reqName, handle: reqHandle }),
        });
        res = await r.json();
      } catch {
        res = await requestSiteAccess(reqEmail, reqName, reqHandle);
      }
      if (res?.ok) {
        setReqStatus(`Access request sent for ${res.email}. We will email your password shortly ✦`);
        setReqEmail("");
        setReqName("");
        setReqHandle("");
      } else {
        setReqErr(res?.error || "Could not send request. Please email otgttw.001@gmail.com directly.");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="gate-screen">
      <div className="gate-box fade-up">
        <img src="/otg-logo-green.png" alt="OTG" className="gate-logo" />
        <div
          style={{
            display: "block",
            width: "fit-content",
            background: "var(--acid)",
            color: "var(--black)",
            fontFamily: "'Space Mono', monospace",
            fontSize: "0.58rem",
            fontWeight: 700,
            letterSpacing: "0.22em",
            padding: "0.38rem 0.85rem",
            textTransform: "uppercase",
            margin: "0 auto 0.85rem",
          }}
        >
          MEMBERS ONLY TILL JAN 23
        </div>
        <div className="gate-eyebrow">PRIVATE DROP ACCESS · LAGOS, NG</div>
        <h1 className="gate-title">ON TO GOD</h1>
        <p className="gate-sub">
          The OTG store is currently locked. Enter your drop password below, or send an email asking for the password.
        </p>

        <form onSubmit={handleEnter}>
          <div className="form-group">
            <label className="form-label">Access Password</label>
            <input
              className="form-input"
              type="password"
              autoFocus
              placeholder="ENTER PASSWORD"
              value={pw}
              onChange={(e) => {
                setPw(e.target.value);
                if (pwErr) setPwErr("");
              }}
              style={{ letterSpacing: "0.18em", textTransform: "uppercase" }}
            />
          </div>
          {pwErr && (
            <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.62rem", color: "#ff7878", marginBottom: "0.9rem" }}>
              {pwErr}
            </div>
          )}
          <button type="submit" className="btn btn-acid" style={{ width: "100%", justifyContent: "center" }}>
            Enter Store →
          </button>
        </form>

        <hr className="gate-divider" />

        <div style={{ textAlign: "center" }}>
          <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.56rem", letterSpacing: "0.22em", color: "var(--acid)", marginBottom: "0.5rem" }}>
            NEED THE PASSWORD?
          </div>
          <p style={{ fontSize: "0.84rem", color: "var(--text-muted)", marginBottom: "1rem", lineHeight: 1.55 }}>
            Send an email to <strong style={{ color: "var(--pure-white)" }}>otgttw.001@gmail.com</strong> asking for the password.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
            <a className="btn btn-outline" style={{ width: "100%", justifyContent: "center" }} href={mailtoHref}>
              Email otgttw.001@gmail.com →
            </a>
            <button
              type="button"
              className="btn btn-outline"
              style={{ width: "100%", justifyContent: "center", borderColor: "#2e312e", color: "var(--acid)" }}
              onClick={() => setShowRequest((s) => !s)}
            >
              {showRequest ? "Hide Email Request Form" : "Or Request Password Right Here"}
            </button>
          </div>
        </div>

        {showRequest && (
          <form onSubmit={handleRequestSubmit} style={{ marginTop: "1.2rem", paddingTop: "1.2rem", borderTop: "1px solid #232523" }}>
            <div className="form-group">
              <label className="form-label">Your Name</label>
              <input className="form-input" placeholder="e.g. Tobi" value={reqName} onChange={(e) => setReqName(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Your Email *</label>
              <input className="form-input" type="email" required placeholder="you@example.com" value={reqEmail} onChange={(e) => setReqEmail(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">IG Handle / WhatsApp (Optional)</label>
              <input className="form-input" placeholder="@yourhandle or +234..." value={reqHandle} onChange={(e) => setReqHandle(e.target.value)} />
            </div>
            {reqErr && (
              <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.6rem", color: "#ff7878", marginBottom: "0.8rem" }}>
                {reqErr}
              </div>
            )}
            {reqStatus && (
              <div style={{ fontFamily: "'Space Mono',monospace", fontSize: "0.62rem", color: "var(--acid)", marginBottom: "0.8rem", lineHeight: 1.5 }}>
                {reqStatus}
              </div>
            )}
            <button type="submit" className="btn btn-green" style={{ width: "100%", justifyContent: "center" }} disabled={sending}>
              {sending ? "Sending Request..." : "Send Email Request →"}
            </button>
          </form>
        )}

        <div style={{ marginTop: "1.5rem", textAlign: "center", fontFamily: "'Space Mono',monospace", fontSize: "0.52rem", color: "#666", letterSpacing: "0.18em" }}>
          ONTOGOD.XYZ · WEAR THE TRUTH
        </div>
      </div>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────────────────────
function App() {
  const [unlocked, setUnlocked] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("paid") === "1") return true;
      return localStorage.getItem("otg_site_unlocked") === "BLACKSHEEP";
    } catch {
      return false;
    }
  });
  const [page, setPage] = useState("home");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedColor, setSelectedColor] = useState("");
  const [cart, setCart] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("otg_cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [returnOrder, setReturnOrder] = useState(null);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [sizeGuideCategory, setSizeGuideCategory] = useState("unisex");
  const [supportTab, setSupportTab] = useState(null);
  const [stockMap, setStockMap] = useState(DEFAULT_STOCK);

  const refreshInventory = async () => {
    let remote = null;
    try {
      const r = await fetch("/api/inventory");
      const json = await r.json();
      if (json?.ok && json.inventory) remote = json.inventory;
    } catch {
      remote = await fetchAllInventory();
    }
    if (remote && Object.keys(remote).length > 0) {
      setStockMap((prev) => {
        const next = { ...prev };
        Object.entries(remote).forEach(([pid, sizes]) => {
          next[pid] = { ...(next[pid] || {}), ...sizes };
        });
        return next;
      });
    }
  };

  useEffect(() => {
    refreshInventory();
  }, []);

  const handleUpdateStock = async (productId, nextSizeMap) => {
    setStockMap((prev) => ({ ...prev, [productId]: nextSizeMap }));
    let ok = false;
    try {
      const r = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, sizeStockMap: nextSizeMap, adminPassword: CONFIG.CREATORS_PASSWORD }),
      });
      const json = await r.json();
      ok = Boolean(json?.ok);
    } catch {
      ok = await updateInventoryProduct(productId, nextSizeMap);
    }
    showToast(ok ? "Stock updated live ✦" : "Updated locally (check Supabase env to persist)");
    return ok;
  };

  useEffect(() => {
    try { localStorage.setItem("otg_cart", JSON.stringify(cart)); } catch {}
  }, [cart]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2800); };
  const openSizeGuide = (cat) => { setSizeGuideCategory(cat); setSizeGuideOpen(true); };
  const openProduct = (product, color = "") => {
    setSelectedProduct(product);
    setSelectedColor(color || "");
    setPage("product");
  };

  const applyLocalOrderStock = (orderedItems) => {
    if (!Array.isArray(orderedItems) || !orderedItems.length) return;
    setStockMap((prev) => {
      const next = { ...prev };
      orderedItems.forEach((item) => {
        const curProd = { ...(next[item.id] || DEFAULT_STOCK[item.id] || {}) };
        if (item.size in curProd || DEFAULT_SIZE_STOCK_MAP[item.size] !== undefined) {
          const curQty = curProd[item.size] ?? DEFAULT_SIZE_STOCK_MAP[item.size] ?? 0;
          curProd[item.size] = Math.max(0, curQty - (item.qty || 1));
        }
        next[item.id] = curProd;
      });
      return next;
    });
    setTimeout(() => { refreshInventory(); }, 1800);
  };

  const addToCart = (item) => {
    const prod = PRODUCTS.find(p => p.id === item.id);
    const available = prod ? (getProductStockSummary(prod, stockMap).perSize[item.size] ?? 0) : item.qty;
    if (available <= 0) {
      showToast(`${item.name} (${item.size}) is sold out`);
      return;
    }
    let clamped = false;
    setCart(prev => {
      const idx = prev.findIndex(i => i.id === item.id && i.size === item.size && i.color === item.color);
      if (idx >= 0) {
        const n = [...prev];
        const nextQty = Math.min(available, n[idx].qty + item.qty);
        if (nextQty < n[idx].qty + item.qty) clamped = true;
        n[idx] = { ...n[idx], qty: nextQty };
        return n;
      }
      return [...prev, { ...item, qty: Math.min(available, item.qty) }];
    });
    showToast(clamped ? `Max available stock (${available}) in bag` : `${item.name} added to bag ✦`);
    setCartOpen(true);
  };

  const removeFromCart = (idx) => setCart(prev => prev.filter((_, i) => i !== idx));
  const clearCart = () => setCart([]);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") === "1") {
      setCart([]);
      window.history.replaceState({}, "", window.location.pathname);
      window.scrollTo(0, 0);
      showToast("Payment received! Thank you for your order ✦");
      setPage("home");
    }
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [page]);

  const showFooter = !["checkout","product"].includes(page);

  const handleNewsletter = async (email) => {
    let result = null;
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: "footer" }),
      });
      result = await res.json();
    } catch {
      result = await subscribeToNewsletter(email, "footer");
    }
    if (result?.ok) {
      try { localStorage.setItem("otg_newsletter_email", email); } catch {}
      showToast("You're on the OTG drop list ✦");
    } else {
      showToast(result?.error || "Could not save email right now");
    }
    return result;
  };

  if (!unlocked) {
    return (
      <>
        <style>{GLOBAL_CSS}</style>
        <PasswordGate
          onUnlock={() => {
            try { localStorage.setItem("otg_site_unlocked", "BLACKSHEEP"); } catch {}
            setUnlocked(true);
            showToast("Welcome to ON TO GOD ✦");
          }}
        />
        <div className={`toast ${toast?"show":""}`}>{toast}</div>
      </>
    );
  }

  return (
    <>
      <style>{GLOBAL_CSS}</style>

      <Nav page={page} setPage={(p) => { setPage(p); setMobileOpen(false); }} cartCount={cartCount} openCart={() => setCartOpen(true)} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} onSupport={setSupportTab} />

      <CartDrawer cart={cart} open={cartOpen} onClose={() => setCartOpen(false)} removeFromCart={removeFromCart} setPage={setPage} />

      <main>
        {page === "home" && <HomePage setPage={setPage} openProduct={openProduct} stockMap={stockMap} />}
        {page === "shop" && <ShopPage setPage={setPage} openProduct={openProduct} stockMap={stockMap} />}
        {page === "product" && selectedProduct && <ProductPage product={selectedProduct} initialColor={selectedColor} addToCart={addToCart} setPage={setPage} openSizeGuide={openSizeGuide} openSupport={setSupportTab} stockMap={stockMap} />}
        {page === "checkout" && <CheckoutPage cart={cart} clearCart={clearCart} setCart={setCart} setPage={setPage} setReturnOrder={setReturnOrder} onOrderComplete={applyLocalOrderStock} onTrackOrder={() => setSupportTab("track")} />}
        {page === "instagram" && <InstagramPage setPage={setPage} />}
        {page === "creators" && <CreatorsPage setPage={setPage} stockMap={stockMap} onUpdateStock={handleUpdateStock} />}
        {page === "about" && <AboutPage />}
      </main>

      {showFooter && <Footer setPage={setPage} onSizeGuide={() => openSizeGuide("unisex")} onSupport={setSupportTab} onNewsletter={handleNewsletter} />}

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} category={sizeGuideCategory} />
      <SupportModal tab={supportTab} setTab={setSupportTab} onClose={() => setSupportTab(null)} />

      <div className={`toast ${toast?"show":""}`}>{toast}</div>
    </>
  );
}

export default App;