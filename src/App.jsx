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
    id: "divine-graffiti-tanktop",
    name: "OTG Divine Graffiti TankTop",
    price: 22000,
    category: "tops",
    tag: "NEW",
    image: "/products-ready/divine-graffiti-tanktop-black.jpg",
    colorImages: {
      "Black": "/products-ready/divine-graffiti-tanktop-black.jpg",
      "White": "/products-ready/divine-graffiti-tanktop-white.jpg",
      "Sky Blue": "/products-ready/divine-graffiti-tanktop-sky-blue.jpg",
      "Green": "/products-ready/divine-graffiti-tanktop-green.jpg",
      "Yellow": "/products-ready/divine-graffiti-tanktop-yellow.jpg",
      "Red": "/products-ready/divine-graffiti-tanktop-red.jpg",
      "Pink": "/products-ready/divine-graffiti-tanktop-pink.jpg",
      "Purple": "/products-ready/divine-graffiti-tanktop-purple.jpg",
    },
    images: [
      "/products-ready/divine-graffiti-tanktop-black.jpg",
      "/products-ready/divine-graffiti-tanktop-white.jpg",
      "/products-ready/divine-graffiti-tanktop-sky-blue.jpg",
      "/products-ready/divine-graffiti-tanktop-green.jpg",
      "/products-ready/divine-graffiti-tanktop-yellow.jpg",
      "/products-ready/divine-graffiti-tanktop-red.jpg",
      "/products-ready/divine-graffiti-tanktop-pink.jpg",
      "/products-ready/divine-graffiti-tanktop-purple.jpg",
    ],
    description: "Raw-edge cotton tank top featuring front Divine Graffiti screen print.",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Black", "White", "Sky Blue", "Green", "Yellow", "Red", "Pink", "Purple"]
  },
  {
    id: "never-luck-always-god-tee",
    name: "OTG Never Luck Always God Tee",
    price: 25000,
    category: "tees",
    tag: "NEW",
    image: "/products-ready/never-luck-always-tee-blue.jpg",
    colorImages: {
      "Black": "/products-ready/never-luck-always-tee-black.jpg",
      "White": "/products-ready/never-luck-always-tee-white.jpg",
      "Sky Blue": "/products-ready/never-luck-always-tee-blue.jpg",
      "Green": "/products-ready/never-luck-always-tee-green.jpg",
      "Yellow": "/products-ready/never-luck-always-tee-yellow.jpg",
      "Red": "/products-ready/never-luck-always-tee-red.jpg",
      "Pink": "/products-ready/never-luck-always-tee-pink.jpg",
      "Purple": "/products-ready/never-luck-always-tee-purple.jpg",
    },
    images: [
      "/products-ready/never-luck-always-tee-black.jpg",
      "/products-ready/never-luck-always-tee-white.jpg",
      "/products-ready/never-luck-always-tee-blue.jpg",
      "/products-ready/never-luck-always-tee-green.jpg",
      "/products-ready/never-luck-always-tee-yellow.jpg",
      "/products-ready/never-luck-always-tee-red.jpg",
      "/products-ready/never-luck-always-tee-pink.jpg",
      "/products-ready/never-luck-always-tee-purple.jpg",
    ],
    description: "High-quality combed cotton tee featuring the signature It's Never Luck, It's Always God graphic print.",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Black", "White", "Sky Blue", "Green", "Yellow", "Red", "Pink", "Purple"]
  },
  {
    id: "otg-plain-tee",
    name: "OTG Plain Tee",
    price: 15000,
    category: "tees",
    tag: "NEW",
    image: "/products-ready/otg-plain-tee-black.jpg",
    colorImages: {
      "Black": "/products-ready/otg-plain-tee-black.jpg",
      "White": "/products-ready/otg-plain-tee-white.jpg",
      "Sky Blue": "/products-ready/otg-plain-tee-sky-blue.jpg",
      "Green": "/products-ready/otg-plain-tee-green.jpg",
      "Yellow": "/products-ready/otg-plain-tee-yellow.jpg",
      "Red": "/products-ready/otg-plain-tee-red.jpg",
      "Pink": "/products-ready/otg-plain-tee-pink.jpg",
      "Purple": "/products-ready/otg-plain-tee-purple.jpg",
    },
    images: [
      "/products-ready/otg-plain-tee-black.jpg",
      "/products-ready/otg-plain-tee-white.jpg",
      "/products-ready/otg-plain-tee-sky-blue.jpg",
      "/products-ready/otg-plain-tee-green.jpg",
      "/products-ready/otg-plain-tee-yellow.jpg",
      "/products-ready/otg-plain-tee-red.jpg",
      "/products-ready/otg-plain-tee-pink.jpg",
      "/products-ready/otg-plain-tee-purple.jpg",
    ],
    description: "Essential heavyweight combed cotton tee in 8 signature OTG colourways.",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Black", "White", "Sky Blue", "Green", "Yellow", "Red", "Pink", "Purple"]
  },
  {
    id: "otg-nocturne",
    name: "OTG Nocturne",
    price: 20000,
    category: "tees",
    tag: "NEW",
    image: "/products-ready/otg-nocturne-black.jpg",
    colorImages: {
      "Black": "/products-ready/otg-nocturne-black.jpg",
      "White": "/products-ready/otg-nocturne-white.jpg",
    },
    images: [
      "/products-ready/otg-nocturne-black.jpg",
      "/products-ready/otg-nocturne-white.jpg",
    ],
    description: "Heavyweight combed cotton tee featuring the signature OTG Nocturne edition.",
    sizes: ["S", "M", "L", "XL"],
    colors: ["Black", "White"]
  }
];

const DEFAULT_SIZE_STOCK = 5; // 5 per size × 4 sizes = 20 pieces per product
const DEFAULT_STOCK = {};
PRODUCTS.forEach(p => { DEFAULT_STOCK[p.id] = {}; (p.sizes || ["S","M","L","XL"]).forEach(s => { DEFAULT_STOCK[p.id][s] = DEFAULT_SIZE_STOCK; }); });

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
  @import url('https://fonts.googleapis.com/css2?family=Boogaloo&family=Nunito:wght@400;600;700;900&family=Space+Mono:wght@400;700&display=swap');
  @import url('https://fonts.googleapis.com/css2?family=Titan+One&family=Cormorant+Garamond:ital,wght@0,400;0,600;1,400&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --black: #0a0a0a;
    --green: #1a6b3a;
    --green-bright: #25a25a;
    --green-dim: #0e3d20;
    --white: #f5f5f5;
    --grey: #141414;
    --grey2: #1e1e1e;
    --grey3: #2a2a2a;
    --gold: #c8a84b;
    --text-muted: #888;
  }

  html { scroll-behavior: smooth; }
  body { background: var(--black); color: var(--white); font-family: 'Nunito', sans-serif; overflow-x: hidden; }

  /* ── NAV ── */
  .nav {
    position: fixed; top: 0; left: 0; right: 0; z-index: 1000;
    display: flex; align-items: center; justify-content: space-between;
    padding: 0 2rem; height: 64px;
    background: rgba(10,10,10,0.85); backdrop-filter: blur(12px);
    border-bottom: 1px solid rgba(26,107,58,0.2);
    transition: background 0.3s;
  }
  .nav-links { display: flex; gap: 2rem; align-items: center; }
  .nav-link {
    font-family: 'Space Mono', monospace; font-size: 0.62rem; letter-spacing: 0.18em;
    text-transform: uppercase; color: var(--text-muted); cursor: pointer;
    transition: color 0.2s; background: none; border: none; padding: 0;
  }
  .nav-link:hover, .nav-link.active { color: var(--white); }
  .nav-logo {
    font-family: 'Boogaloo', cursive; font-size: 1.8rem; letter-spacing: 0.06em;
    color: var(--white); cursor: pointer; position: absolute; left: 50%; transform: translateX(-50%);
    display: flex; align-items: center; gap: 0.45rem; white-space: nowrap;
  }
  .nav-logo-img { height: 28px; width: auto; display: block; object-fit: contain; }
  .nav-logo span { color: var(--green-bright); }
  .nav-right { display: flex; align-items: center; gap: 1.2rem; }
  .cart-btn {
    font-family: 'Space Mono', monospace; font-size: 0.62rem; letter-spacing: 0.18em;
    background: none; border: 1px solid var(--green); color: var(--green-bright);
    padding: 0.45rem 1.1rem; cursor: pointer; transition: all 0.2s; text-transform: uppercase;
  }
  .cart-btn:hover { background: var(--green); color: var(--white); }
  .hamburger { display: none; flex-direction: column; gap: 5px; cursor: pointer; background: none; border: none; padding: 0.3rem; }
  .hamburger span { display: block; width: 22px; height: 2px; background: var(--white); transition: all 0.3s; }

  /* ── HERO ── */
  .hero {
    position: relative; height: 100vh; display: flex; align-items: center; justify-content: center;
    overflow: hidden; text-align: center;
  }
  .hero-video {
    position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 0;
  }
  .hero-overlay {
    position: absolute; inset: 0; background: linear-gradient(135deg, rgba(10,10,10,0.82) 0%, rgba(10,50,25,0.65) 50%, rgba(10,10,10,0.85) 100%); z-index: 1;
  }
  .hero-content { position: relative; z-index: 2; padding: 1rem; }
  .hero-eyebrow {
    font-family: 'Space Mono', monospace; font-size: 0.6rem; letter-spacing: 0.5em;
    color: var(--green-bright); text-transform: uppercase; margin-bottom: 1.2rem;
    display: flex; align-items: center; justify-content: center; gap: 1rem;
  }
  .hero-eyebrow::before, .hero-eyebrow::after { content: ''; display: block; width: 40px; height: 1px; background: var(--green-bright); opacity: 0.5; }
  .hero-title {
    font-family: 'Boogaloo', cursive; font-size: clamp(4rem, 14vw, 10rem);
    line-height: 0.9; letter-spacing: 0.02em; margin-bottom: 1.5rem;
    text-shadow: 0 4px 40px rgba(0,0,0,0.6);
  }
  .hero-title .green { color: var(--green-bright); }
  .hero-sub {
    font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: clamp(1rem, 2.5vw, 1.4rem);
    color: rgba(245,245,245,0.75); margin-bottom: 2.5rem; letter-spacing: 0.04em;
  }
  .hero-btns { display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap; }

  /* ── BUTTONS ── */
  .btn {
    font-family: 'Space Mono', monospace; font-size: 0.62rem; letter-spacing: 0.2em;
    text-transform: uppercase; padding: 0.9rem 2rem; cursor: pointer; border: none;
    transition: all 0.25s; display: inline-flex; align-items: center; gap: 0.5rem;
  }
  .btn-green { background: var(--green); color: var(--white); }
  .btn-green:hover { background: var(--green-bright); }
  .btn-outline { background: transparent; color: var(--white); border: 1px solid rgba(255,255,255,0.4); }
  .btn-outline:hover { border-color: var(--white); background: rgba(255,255,255,0.05); }
  .btn-gold { background: var(--gold); color: var(--black); }
  .btn-gold:hover { background: #e0bc6a; }

  /* ── SECTIONS ── */
  .section { padding: 5rem 2rem; max-width: 1400px; margin: 0 auto; }
  .section-eyebrow {
    font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.4em;
    color: var(--green-bright); text-transform: uppercase; margin-bottom: 0.8rem;
  }
  .section-title {
    font-family: 'Boogaloo', cursive; font-size: clamp(2.5rem, 6vw, 4.5rem);
    line-height: 1; letter-spacing: 0.02em; margin-bottom: 1rem;
  }
  .section-divider { width: 60px; height: 3px; background: var(--green); margin-bottom: 2.5rem; }

  /* ── COLLECTIONS ROW (homepage) ── */
  .collections-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: var(--grey3); }
  .collection-card {
    position: relative; aspect-ratio: 3/4; overflow: hidden; cursor: pointer; background: var(--grey);
  }
  .collection-card img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.5s ease; }
  .collection-card:hover img { transform: scale(1.06); }
  .collection-card-overlay {
    position: absolute; inset: 0; background: linear-gradient(to top, rgba(10,10,10,0.9) 0%, transparent 50%);
    display: flex; flex-direction: column; justify-content: flex-end; padding: 1.5rem;
  }
  .collection-card-name {
    font-family: 'Boogaloo', cursive; font-size: 1.6rem; letter-spacing: 0.04em; margin-bottom: 0.3rem;
  }
  .collection-card-count { font-family: 'Space Mono', monospace; font-size: 0.55rem; color: var(--green-bright); letter-spacing: 0.2em; }

  /* ── SHOP LAYOUT ── */
  .shop-layout { display: grid; grid-template-columns: 240px 1fr; gap: 2rem; align-items: start; }
  .shop-sidebar {
    position: sticky; top: 80px; background: var(--grey); border: 1px solid var(--grey3); padding: 1.5rem;
  }
  .sidebar-heading {
    font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.3em;
    color: var(--green-bright); text-transform: uppercase; margin-bottom: 1.2rem; padding-bottom: 0.8rem;
    border-bottom: 1px solid var(--grey3);
  }
  .sidebar-filter {
    display: block; width: 100%; text-align: left; background: none; border: none;
    font-family: 'Nunito', sans-serif; font-size: 0.9rem; font-weight: 600;
    color: var(--text-muted); padding: 0.6rem 0.8rem; cursor: pointer; transition: all 0.2s;
    border-left: 2px solid transparent;
  }
  .sidebar-filter:hover { color: var(--white); }
  .sidebar-filter.active { color: var(--green-bright); border-left-color: var(--green-bright); background: rgba(26,107,58,0.08); }
  .search-input {
    width: 100%; background: var(--grey2); border: 1px solid var(--grey3); border-bottom: 2px solid var(--green);
    color: var(--white); padding: 0.7rem 1rem; font-family: 'Nunito', sans-serif; font-size: 0.9rem;
    outline: none; margin-bottom: 1.5rem;
  }
  .search-input::placeholder { color: var(--text-muted); }

  /* ── PRODUCT GRID ── */
  .product-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.5rem; }
  .product-card { background: var(--grey); border: 1px solid var(--grey3); overflow: hidden; transition: border-color 0.2s; }
  .product-card:hover { border-color: var(--green); }
  .product-img-wrap { position: relative; aspect-ratio: 3/4; overflow: hidden; background: var(--grey2); }
  .product-img-wrap img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
  .product-card:hover .product-img-wrap img { transform: scale(1.04); }
  .product-overlay {
    position: absolute; inset: 0; background: rgba(10,10,10,0.5); display: flex;
    align-items: center; justify-content: center; opacity: 0; transition: opacity 0.3s;
  }
  .product-card:hover .product-overlay { opacity: 1; }
  .product-tag {
    position: absolute; top: 0.8rem; left: 0.8rem; background: var(--green);
    color: var(--white); font-family: 'Space Mono', monospace; font-size: 0.5rem;
    letter-spacing: 0.2em; padding: 0.25rem 0.6rem; text-transform: uppercase;
  }
  .product-tag.gold { background: var(--gold); color: var(--black); }
  .product-info { padding: 1rem; }
  .product-name { font-family: 'Nunito', sans-serif; font-weight: 700; font-size: 0.95rem; margin-bottom: 0.3rem; }
  .product-price { font-family: 'Space Mono', monospace; font-size: 0.75rem; color: var(--green-bright); }

  /* ── PRODUCT PAGE ── */
  .product-page { display: grid; grid-template-columns: 1fr 1fr; gap: 3rem; padding-top: 5rem; }
  .product-images { position: sticky; top: 80px; }
  .product-main-img { width: 100%; aspect-ratio: 1/1; object-fit: contain; background: var(--grey); margin-bottom: 0.8rem; transition: opacity 0.15s ease; }
  .product-thumbs { display: flex; gap: 0.6rem; flex-wrap: wrap; }
  .product-thumb { width: 70px; height: 90px; object-fit: cover; cursor: pointer; border: 2px solid transparent; transition: border-color 0.2s; opacity: 0.7; }
  .product-thumb.active, .product-thumb:hover { border-color: var(--green-bright); opacity: 1; }
  .product-detail-name { font-family: 'Boogaloo', cursive; font-size: 2.5rem; line-height: 1.1; margin-bottom: 0.5rem; }
  .product-detail-price { font-family: 'Space Mono', monospace; font-size: 1.1rem; color: var(--green-bright); margin-bottom: 1.5rem; }
  .size-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.5rem; margin-bottom: 1.5rem; }
  .size-btn {
    padding: 0.6rem; text-align: center; border: 1px solid var(--grey3); background: var(--grey);
    color: var(--text-muted); font-family: 'Space Mono', monospace; font-size: 0.65rem;
    cursor: pointer; transition: all 0.2s; letter-spacing: 0.1em;
  }
  .size-btn:hover { border-color: var(--green-bright); color: var(--white); }
  .size-btn.selected { background: var(--green); border-color: var(--green); color: var(--white); }
  .size-btn.disabled { opacity: 0.3; cursor: not-allowed; }
  .qty-control { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.5rem; }
  .qty-btn { width: 36px; height: 36px; background: var(--grey2); border: 1px solid var(--grey3); color: var(--white); font-size: 1.1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.2s; }
  .qty-btn:hover { border-color: var(--green); }
  .qty-num { font-family: 'Space Mono', monospace; font-size: 1rem; min-width: 2rem; text-align: center; }

  /* ── CART DRAWER ── */
  .cart-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.7); z-index: 1500; }
  .cart-drawer {
    position: fixed; top: 0; right: 0; bottom: 0; width: 420px; max-width: 100vw;
    background: var(--grey); z-index: 1600; display: flex; flex-direction: column;
    transform: translateX(100%); transition: transform 0.35s cubic-bezier(0.4,0,0.2,1);
    border-left: 1px solid var(--grey3);
  }
  .cart-drawer.open { transform: translateX(0); }
  .cart-drawer-header {
    display: flex; justify-content: space-between; align-items: center;
    padding: 1.5rem; border-bottom: 1px solid var(--grey3);
  }
  .cart-drawer-title { font-family: 'Boogaloo', cursive; font-size: 1.5rem; letter-spacing: 0.04em; }
  .cart-close { background: none; border: none; color: var(--white); font-size: 1.3rem; cursor: pointer; }
  .cart-items { flex: 1; overflow-y: auto; padding: 1rem; display: flex; flex-direction: column; gap: 1rem; }
  .cart-item { display: grid; grid-template-columns: 70px 1fr auto; gap: 0.8rem; padding: 0.8rem; background: var(--grey2); border: 1px solid var(--grey3); }
  .cart-item img { width: 70px; height: 90px; object-fit: cover; }
  .cart-item-name { font-weight: 700; font-size: 0.9rem; margin-bottom: 0.2rem; }
  .cart-item-meta { font-family: 'Space Mono', monospace; font-size: 0.6rem; color: var(--text-muted); }
  .cart-item-price { font-family: 'Space Mono', monospace; font-size: 0.8rem; color: var(--green-bright); align-self: center; }
  .cart-remove { background: none; border: none; color: var(--text-muted); cursor: pointer; font-size: 1rem; transition: color 0.2s; }
  .cart-remove:hover { color: #e55; }
  .cart-footer { padding: 1.5rem; border-top: 1px solid var(--grey3); }
  .cart-total-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.2rem; }
  .cart-total-label { font-family: 'Space Mono', monospace; font-size: 0.65rem; letter-spacing: 0.15em; color: var(--text-muted); }
  .cart-total-value { font-family: 'Space Mono', monospace; font-size: 1rem; color: var(--green-bright); }

  /* ── CHECKOUT ── */
  .checkout-page { padding: 6rem 2rem 3rem; max-width: 1100px; margin: 0 auto; }
  .checkout-grid { display: grid; grid-template-columns: 1fr 380px; gap: 2.5rem; }
  .checkout-card { background: var(--grey); border: 1px solid var(--grey3); padding: 1.8rem; margin-bottom: 1.5rem; }
  .checkout-card-title { font-family: 'Boogaloo', cursive; font-size: 1.3rem; letter-spacing: 0.04em; margin-bottom: 1.5rem; padding-bottom: 0.8rem; border-bottom: 1px solid var(--grey3); }
  .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
  .form-group { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 1rem; }
  .form-label { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.2em; color: var(--text-muted); text-transform: uppercase; }
  .form-input {
    background: var(--grey2); border: 1px solid var(--grey3); border-bottom: 2px solid var(--green);
    color: var(--white); padding: 0.75rem 1rem; font-family: 'Nunito', sans-serif; font-size: 0.95rem;
    outline: none; transition: border-color 0.2s; width: 100%;
  }
  .form-input:focus { border-bottom-color: var(--green-bright); }
  .form-select { background: var(--grey2); border: 1px solid var(--grey3); border-bottom: 2px solid var(--green); color: var(--white); padding: 0.75rem 1rem; font-family: 'Nunito', sans-serif; font-size: 0.95rem; outline: none; width: 100%; cursor: pointer; }
  .pay-option { display: flex; align-items: center; gap: 1rem; padding: 1rem; border: 1px solid var(--grey3); cursor: pointer; transition: border-color 0.2s; margin-bottom: 0.8rem; }
  .pay-option.selected { border-color: var(--green-bright); background: rgba(26,107,58,0.08); }
  .pay-option-radio { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--grey3); flex-shrink: 0; transition: all 0.2s; }
  .pay-option.selected .pay-option-radio { border-color: var(--green-bright); background: var(--green-bright); }
  .order-summary-item { display: flex; justify-content: space-between; padding: 0.7rem 0; border-bottom: 1px solid var(--grey3); font-size: 0.9rem; }
  .order-summary-total { display: flex; justify-content: space-between; padding: 1rem 0 0; font-weight: 700; font-family: 'Space Mono', monospace; }
  .stepper { display: flex; gap: 0; margin-bottom: 2.5rem; }
  .step { flex: 1; text-align: center; padding: 0.8rem; font-family: 'Space Mono', monospace; font-size: 0.6rem; letter-spacing: 0.15em; text-transform: uppercase; border-bottom: 2px solid var(--grey3); color: var(--text-muted); }
  .step.active { border-bottom-color: var(--green-bright); color: var(--green-bright); }
  .step.done { border-bottom-color: var(--green); color: var(--green-bright); }
  .referral-input-row { display: flex; gap: 0.5rem; }
  .referral-status { font-family: 'Space Mono', monospace; font-size: 0.6rem; margin-top: 0.5rem; }

  /* ── CREATORS PAGE ── */
  .creators-page { min-height: 100vh; background: var(--black); padding-top: 5rem; }
  .creators-login { max-width: 460px; margin: 0 auto; padding: 4rem 2rem; }
  .creators-dashboard { padding: 2rem; max-width: 900px; margin: 0 auto; }
  .stat-card { background: var(--grey); border: 1px solid var(--grey3); border-top: 3px solid var(--green); padding: 1.5rem; text-align: center; }
  .stat-value { font-family: 'Boogaloo', cursive; font-size: 2.2rem; color: var(--green-bright); }
  .stat-label { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.2em; color: var(--text-muted); margin-top: 0.3rem; }

  /* ── TOAST ── */
  .toast {
    position: fixed; bottom: 2rem; left: 50%; transform: translateX(-50%) translateY(100px);
    background: var(--green); color: var(--white); padding: 0.8rem 1.8rem;
    font-family: 'Space Mono', monospace; font-size: 0.65rem; letter-spacing: 0.15em;
    z-index: 9999; transition: transform 0.3s; white-space: nowrap;
  }
  .toast.show { transform: translateX(-50%) translateY(0); }

  /* ── SOCIAL / INSTAGRAM PAGE ── */
  .ig-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
  .ig-card {
    position: relative; aspect-ratio: 1/1; overflow: hidden; background: var(--grey2);
    border: 1px solid var(--grey3); cursor: pointer;
  }
  .ig-card img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s ease; }
  .ig-card:hover img { transform: scale(1.06); }
  .ig-card-overlay {
    position: absolute; inset: 0; background: rgba(10,10,10,0.62);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: 0.4rem; padding: 1rem; text-align: center; opacity: 0; transition: opacity 0.25s;
  }
  .ig-card:hover .ig-card-overlay { opacity: 1; }

  /* ── FOOTER ── */
  .footer { background: var(--grey); border-top: 1px solid var(--grey3); padding: 4rem 2rem 2rem; }
  .footer-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr; gap: 3rem; max-width: 1400px; margin: 0 auto 3rem; }
  .footer-brand { font-family: 'Boogaloo', cursive; font-size: 2.5rem; color: var(--white); margin-bottom: 0.8rem; display: flex; align-items: center; gap: 0.6rem; }
  .footer-brand img { height: 34px; width: auto; display: block; object-fit: contain; }
  .footer-brand span { color: var(--green-bright); }
  .footer-tagline { font-family: 'Cormorant Garamond', serif; font-style: italic; color: var(--text-muted); font-size: 0.95rem; }
  .footer-col-title { font-family: 'Space Mono', monospace; font-size: 0.58rem; letter-spacing: 0.3em; color: var(--green-bright); text-transform: uppercase; margin-bottom: 1.2rem; }
  .footer-link { display: block; color: var(--text-muted); font-size: 0.88rem; margin-bottom: 0.7rem; cursor: pointer; transition: color 0.2s; text-decoration: none; }
  .footer-link:hover { color: var(--white); }
  .footer-bottom { display: flex; justify-content: space-between; align-items: center; max-width: 1400px; margin: 0 auto; padding-top: 2rem; border-top: 1px solid var(--grey3); font-family: 'Space Mono', monospace; font-size: 0.55rem; color: var(--text-muted); }

  /* ── EMPTY STATE ── */
  .empty-state { text-align: center; padding: 5rem 2rem; color: var(--text-muted); }
  .empty-state-icon { font-size: 3rem; margin-bottom: 1rem; }
  .empty-state-text { font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: 1.2rem; }

  /* ── MODAL ── */
  .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.88); z-index: 3000; display: flex; align-items: center; justify-content: center; padding: 1rem; }
  .modal-box { background: var(--grey); border: 1px solid var(--grey3); width: 100%; max-width: 460px; padding: 2rem; }
  .modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
  .modal-title { font-family: 'Boogaloo', cursive; font-size: 1.5rem; color: var(--green-bright); }
  .modal-close { background: none; border: none; color: var(--white); font-size: 1.3rem; cursor: pointer; }

  /* ── MOBILE ── */
  .mobile-menu {
    position: fixed; top: 64px; left: 0; right: 0; background: var(--grey);
    border-bottom: 1px solid var(--grey3); z-index: 900; padding: 1.5rem;
    display: flex; flex-direction: column; gap: 1rem;
    transform: translateY(-100%); opacity: 0; transition: all 0.3s; pointer-events: none;
  }
  .mobile-menu.open { transform: translateY(0); opacity: 1; pointer-events: all; }

  @media (max-width: 1024px) {
    .product-grid { grid-template-columns: repeat(2, 1fr); }
    .collections-row { grid-template-columns: repeat(2, 1fr); }
    .shop-layout { grid-template-columns: 1fr; }
    .shop-sidebar { position: static; }
    .footer-grid { grid-template-columns: 1fr 1fr; gap: 2rem; }
    .checkout-grid { grid-template-columns: 1fr; }
    .product-page { grid-template-columns: 1fr; }
    .product-images { position: static; }
  }
  @media (max-width: 768px) {
    .nav-links { display: none; }
    .hamburger { display: flex; }
    .nav-logo { position: static; transform: none; }
    .nav { justify-content: space-between; }
    .hero-btns { flex-direction: column; align-items: center; }
    .product-grid { grid-template-columns: repeat(2, 1fr); gap: 0.8rem; }
    .collections-row { grid-template-columns: repeat(2, 1fr); }
    .form-row { grid-template-columns: 1fr; }
    .footer-grid { grid-template-columns: 1fr; gap: 2rem; }
    .ig-grid { grid-template-columns: repeat(2, 1fr); gap: 0.7rem; }
    .footer-bottom { flex-direction: column; gap: 1rem; text-align: center; }
    .section { padding: 3rem 1rem; }
    .cart-drawer { width: 100%; }
  }
  @keyframes fadeUp { from { opacity:0; transform: translateY(20px); } to { opacity:1; transform: translateY(0); } }
  .fade-up { animation: fadeUp 0.5s ease forwards; }
`;

// ── SUPPORT / POLICY MODAL ──────────────────────────────────────────────────
function SupportModal({ tab, setTab, onClose }) {
  if (!tab) return null;
  const tabs = [
    { key: "shipping", label: "Shipping" },
    { key: "returns", label: "Returns" },
    { key: "care", label: "Care" },
    { key: "privacy", label: "Privacy & Terms" },
  ];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-box"
        style={{ maxWidth: "660px", maxHeight: "84vh", overflowY: "auto" }}
        onClick={e => e.stopPropagation()}
      >
        <div className="modal-header">
          <span className="modal-title">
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
              <strong style={{ color: "var(--white)" }}>2. Size Exchanges & Faulty Items:</strong> If you received a defective, damaged, or incorrect item, OTG covers replacement delivery at no extra cost. Size exchanges are subject to remaining drop stock (each piece is limited to 20 units).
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
              <strong style={{ color: "var(--white)" }}>Limited Drop Terms:</strong> All pieces are priced in Nigerian Naira (₦) and sold on a first-come basis while stock lasts (20 pieces per style).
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
function Nav({ page, setPage, cartCount, openCart, mobileOpen, setMobileOpen }) {
  const pages = ["home","shop","instagram","about"];
  return (
    <>
      <nav className="nav">
        <div className="nav-links">
          {pages.map(p => (
            <button key={p} className={`nav-link ${page===p?"active":""}`} onClick={() => { setPage(p); setMobileOpen(false); }}>
              {p.charAt(0).toUpperCase()+p.slice(1)}
            </button>
          ))}
        </div>
        <div className="nav-logo" onClick={() => setPage("home")}>
          <img src="/otg-logo-green.png" alt="OTG Logo" className="nav-logo-img" />
          <div>OT<span>G</span></div>
        </div>
        <div className="nav-right">
          <button className="cart-btn" onClick={openCart}>
            Bag {cartCount > 0 && `(${cartCount})`}
          </button>
          <button className="hamburger" onClick={() => setMobileOpen(!mobileOpen)}>
            <span /><span /><span />
          </button>
        </div>
      </nav>
      <div className={`mobile-menu ${mobileOpen?"open":""}`}>
        {[...pages,"creators"].map(p => (
          <button key={p} className={`nav-link ${page===p?"active":""}`} style={{fontSize:"0.9rem",letterSpacing:"0.1em"}} onClick={() => { setPage(p); setMobileOpen(false); }}>
            {p === "creators" ? "Creators ✦" : p.charAt(0).toUpperCase()+p.slice(1)}
          </button>
        ))}
        <button className="btn btn-green" style={{width:"100%",justifyContent:"center"}} onClick={() => { openCart(); setMobileOpen(false); }}>
          View Bag {cartCount > 0 && `(${cartCount})`}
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

// ── PRODUCT CARD ──────────────────────────────────────────────────────────────
function ProductCard({ product, onClick }) {
  const isComingSoon = product.price === 0;
  return (
    <div className="product-card" onClick={() => !isComingSoon && onClick()} style={{cursor: isComingSoon ? "default" : "pointer"}}>
      <div className="product-img-wrap">
        <img 
          src={product.image} 
          alt={product.name} 
          onError={(e) => {
            e.target.style.display = 'none';
            const parent = e.target.parentNode;
            const placeholder = document.createElement('div');
            placeholder.style.cssText = 'width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#1a1a1a;color:#888;font-size:0.8rem;padding:0.5rem;text-align:center;';
            placeholder.textContent = product.name;
            parent.appendChild(placeholder);
          }}
        />
        {isComingSoon ? (
          <span className="product-tag gold">Coming Soon</span>
        ) : product.tag ? (
          <span className="product-tag">{product.tag}</span>
        ) : null}
        {!isComingSoon && (
          <div className="product-overlay">
            <button className="btn btn-green" style={{fontSize:"0.58rem"}}>View Details</button>
          </div>
        )}
      </div>
      <div className="product-info">
        <div className="product-name">{product.name}</div>
        <div className="product-price">
          {isComingSoon
            ? <span style={{color:"var(--gold)",fontSize:"0.62rem",letterSpacing:"0.15em"}}>COMING SOON</span>
            : fmt(product.price)
          }
        </div>
      </div>
    </div>
  );
}

// ── HOME PAGE ─────────────────────────────────────────────────────────────────
function HomePage({ setPage, setSelectedProduct }) {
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

  const featured = PRODUCTS.filter(p => p.price > 0).slice(0, 4);

  return (
    <div>
      {/* HERO */}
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
          <div className="hero-eyebrow">EST. MMXXV · LAGOS, NIGERIA</div>
          <h1 className="hero-title">
            ON TO<br/><span className="green">GOD</span>
          </h1>
          <p className="hero-sub">Wear the Truth. Live the Culture.</p>
          <div className="hero-btns">
            <button className="btn btn-green" onClick={() => setPage("shop")}>Shop Now →</button>
            <button className="btn btn-outline" onClick={() => setPage("about")}>Our Story</button>
          </div>
        </div>
      </section>

      {/* DELIVERY BANNER */}
      <div style={{background:"var(--grey2)",padding:"0.6rem 0",textAlign:"center",borderBottom:"1px solid var(--grey3)"}}>
        <span style={{fontFamily:"'Space Mono',monospace",fontSize:"0.55rem",letterSpacing:"0.4em",color:"var(--green-bright)"}}>
          NATIONWIDE DELIVERY WITHIN 5–7 WORKING DAYS · SECURE BACHS CHECKOUT
        </span>
      </div>

      {/* FEATURED */}
      <div className="section">
        <div className="section-eyebrow">Available Now</div>
        <h2 className="section-title">Featured Pieces</h2>
        <div className="section-divider" />
        <div className="product-grid" style={{gridTemplateColumns:"repeat(4,1fr)"}}>
          {featured.map(p => (
            <ProductCard key={p.id} product={p} onClick={() => { setSelectedProduct(p); setPage("product"); }} />
          ))}
        </div>
        <div style={{textAlign:"center",marginTop:"2.5rem"}}>
          <button className="btn btn-outline" onClick={() => setPage("shop")}>View All Products →</button>
        </div>
      </div>

      {/* MANIFESTO BAND */}
      <div style={{background:"var(--green)",padding:"3rem 2rem",textAlign:"center"}}>
        <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.6rem",letterSpacing:"0.5em",color:"rgba(255,255,255,0.6)",marginBottom:"1rem"}}>OTG MANIFESTO</div>
        <p style={{fontFamily:"'Cormorant Garamond',serif",fontStyle:"italic",fontSize:"clamp(1.3rem,3vw,2rem)",color:"var(--white)",maxWidth:"700px",margin:"0 auto",lineHeight:1.5}}>
          "We don't follow trends. We build culture from Lagos to the world — On To God."
        </p>
      </div>

      {/* REFERRAL CTA */}
      <div className="section" style={{textAlign:"center"}}>
        <div className="section-eyebrow">Creators Program</div>
        <h2 className="section-title">Earn With OTG</h2>
        <div className="section-divider" style={{margin:"0 auto 2rem"}} />
        <p style={{color:"var(--text-muted)",fontSize:"1rem",maxWidth:"500px",margin:"0 auto 2rem",lineHeight:1.7}}>
          Share your code. Your people get 5% off, you earn 7% commission on every order. No cap.
        </p>
        <button className="btn btn-green" onClick={() => window.open("https://wa.me/2348136437912?text=Hi+OTG%2C+I+want+to+become+a+creator","_blank")}>
          Become a Creator →
        </button>
      </div>
    </div>
  );
}

// ── SHOP PAGE ─────────────────────────────────────────────────────────────────
function ShopPage({ setPage, setSelectedProduct }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const cats = [
    { key: "all", label: "All Products" },
    { key: "tops", label: "Tops" },
    { key: "tees", label: "Tees" },
  ];
  const filtered = PRODUCTS
    .filter(p => filter === "all" || p.category === filter)
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  const available = filtered.filter(p => p.price > 0);
  const comingSoon = filtered.filter(p => p.price === 0);

  return (
    <div style={{paddingTop:"64px",minHeight:"100vh",background:"var(--black)"}}>
      <div style={{padding:"2.5rem 2rem 1rem",borderBottom:"1px solid var(--grey3)",background:"var(--grey)"}}>
        <div className="section-eyebrow">ontogod.xyz</div>
        <h1 className="section-title">The Shop</h1>
      </div>
      <div style={{maxWidth:"1400px",margin:"0 auto",padding:"2rem"}}>
        <div className="shop-layout">
          {/* SIDEBAR */}
          <aside className="shop-sidebar">
            <div className="sidebar-heading">Search</div>
            <input className="search-input" placeholder="Search products..." value={search} onChange={e => setSearch(e.target.value)} />
            <div className="sidebar-heading">Categories</div>
            {cats.map(c => (
              <button key={c.key} className={`sidebar-filter ${filter===c.key?"active":""}`} onClick={() => setFilter(c.key)}>
                {c.label}
                <span style={{float:"right",fontSize:"0.7rem",color:"var(--text-muted)"}}>
                  {c.key === "all" ? PRODUCTS.length : PRODUCTS.filter(p=>p.category===c.key).length}
                </span>
              </button>
            ))}
            <div style={{marginTop:"2rem",padding:"1rem",background:"rgba(26,107,58,0.08)",border:"1px solid rgba(26,107,58,0.2)"}}>
              <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",color:"var(--green-bright)",letterSpacing:"0.2em",marginBottom:"0.5rem"}}>HAVE A CODE?</div>
              <p style={{fontSize:"0.8rem",color:"var(--text-muted)",lineHeight:1.5}}>Enter your referral code at checkout for 5% off your order.</p>
            </div>
          </aside>

          {/* PRODUCTS */}
          <div>
            {filtered.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🔍</div>
                <p className="empty-state-text">No products found</p>
              </div>
            ) : (
              <>
                {available.length > 0 && (
                  <>
                    {comingSoon.length > 0 && (
                      <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.3em",color:"var(--green-bright)",marginBottom:"1rem"}}>
                        AVAILABLE NOW — {available.length} PIECES
                      </div>
                    )}
                    <div className="product-grid" style={{marginBottom: comingSoon.length > 0 ? "3rem" : 0}}>
                      {available.map(p => (
                        <ProductCard key={p.id} product={p} onClick={() => { setSelectedProduct(p); setPage("product"); }} />
                      ))}
                    </div>
                  </>
                )}
                {comingSoon.length > 0 && (
                  <>
                    <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.3em",color:"var(--gold)",marginBottom:"1rem",paddingTop:"1rem",borderTop:"1px solid var(--grey3)"}}>
                      COMING SOON — {comingSoon.length} DROPS
                    </div>
                    <div className="product-grid">
                      {comingSoon.map(p => <ProductCard key={p.id} product={p} onClick={() => {}} />)}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PRODUCT PAGE ──────────────────────────────────────────────────────────────
function ProductPage({ product, addToCart, setPage, openSizeGuide, openSupport }) {
  const [activeImg, setActiveImg] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState(product.colors?.[0] || "");
  const [qty, setQty] = useState(1);
  const [stock, setStock] = useState(null);
  const [imgError, setImgError] = useState(false);

  const imgs = product.images?.length ? product.images : [product.image];
  const sizeStock = (s) => stock ? (stock[s] ?? DEFAULT_SIZE_STOCK) : DEFAULT_SIZE_STOCK;
  const totalProductStock = product.sizes.reduce((sum, s) => sum + sizeStock(s), 0);
  const maxQty = size ? Math.max(1, sizeStock(size)) : DEFAULT_SIZE_STOCK;
  const activeSrc = product.colorImages?.[color] || imgs[activeImg] || product.image;

  useEffect(() => {
    setActiveImg(0); setSize(""); setColor(product.colors?.[0] || ""); setQty(1); setImgError(false);
    fetchStock(product.id).then(s => setStock(s));
    const toPreload = [...new Set([product.image, ...(product.images || []), ...Object.values(product.colorImages || {})])];
    toPreload.forEach((src) => {
      if (src) {
        const preloader = new window.Image();
        preloader.src = src;
      }
    });
  }, [product.id]);

  useEffect(() => {
    setImgError(false);
  }, [activeSrc]);

  const handleColorSelect = (c) => {
    setColor(c);
    const mappedImg = product.colorImages?.[c];
    if (mappedImg) {
      const idx = imgs.indexOf(mappedImg);
      if (idx >= 0) setActiveImg(idx);
    }
  };

  const handleThumbSelect = (img, i) => {
    setActiveImg(i);
    if (product.colorImages) {
      const matched = Object.entries(product.colorImages).find(([, url]) => url === img);
      if (matched) setColor(matched[0]);
    }
  };

  return (
    <div style={{paddingTop:"64px",background:"var(--black)",minHeight:"100vh"}}>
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
                alt={`${product.name}${color ? ` - ${color}` : ""}`} 
                onLoad={() => setImgError(false)}
                onError={() => setImgError(true)}
              />
            )}
            {imgs.length > 1 && (
              <div className="product-thumbs">
                {imgs.map((img, i) => (
                  <img key={i} className={`product-thumb ${activeSrc===img?"active":""}`} src={img} alt="" onClick={() => handleThumbSelect(img, i)} onError={e => e.target.style.opacity="0.2"} />
                ))}
              </div>
            )}
          </div>

          {/* DETAILS */}
          <div>
            {product.tag && <span className="product-tag" style={{position:"static",display:"inline-block",marginBottom:"1rem"}}>{product.tag}</span>}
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
                Select Size {size && <span style={{color:"var(--green-bright)"}}>— {size} ({sizeStock(size)} left)</span>}
                {!size && <span style={{color:"var(--green-bright)"}}> · {totalProductStock} left</span>}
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
                    {s}{stockQty === 0 && <span style={{display:"block",fontSize:"0.45rem"}}>SOLD</span>}
                  </button>
                );
              })}
            </div>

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
function CheckoutPage({ cart, clearCart, setCart, setPage, setReturnOrder }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ firstName:"", lastName:"", email:"", phone:"", address:"", city:"", state:"", lga:"" });
  const [payMethod, setPayMethod] = useState("bachs");
  const [referralCode, setReferralCode] = useState("");
  const [referralStatus, setReferralStatus] = useState(null);
  const [referralData, setReferralData] = useState(null);
  const [checkingRef, setCheckingRef] = useState(false);
  const [note, setNote] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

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
          <p style={{ color: "var(--text-muted)", marginBottom: "1.5rem", fontSize: "0.9rem" }}>
            Thank you, <strong>{form.firstName}</strong>. We've received your order and will begin processing it shortly for delivery to <strong>{form.lga}</strong>.
          </p>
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

// ── CREATORS PAGE ────────────────────────────────────────────────────────────
function CreatorsPage({ setPage }) {
  const [pwInput, setPwInput] = useState("");
  const [pwOk, setPwOk] = useState(false);
  const [pwError, setPwError] = useState("");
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
    <div className="creators-page" style={{display:"flex",alignItems:"center",justifyContent:"center"}}>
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
    { img: "/hero-poster.jpg", caption: "OTG Summer Drop · Lagos Editorial", tag: "@o.t.g_ttw" },
    { img: "/products-ready/divine-graffiti-tanktop-black.jpg", caption: "OTG Divine Graffiti TankTop", tag: "₦22,000" },
    { img: "/products-ready/never-luck-always-tee-blue.jpg", caption: "OTG Never Luck Always God Tee", tag: "₦25,000" },
    { img: "/products-ready/otg-plain-tee-purple.jpg", caption: "OTG Plain Tee — 8 Colourways", tag: "₦15,000" },
    { img: "/products-ready/otg-nocturne-black.jpg", caption: "OTG Nocturne — Black & White", tag: "₦20,000" },
    { img: "/products-ready/divine-graffiti-tanktop-sky-blue.jpg", caption: "OTG Divine Graffiti TankTop — Sky Blue", tag: "LIMITED · 20 PCS" },
  ];

  return (
    <div style={{paddingTop:"64px",background:"var(--black)",minHeight:"100vh"}}>
      <div style={{background:"linear-gradient(135deg, var(--green-dim) 0%, var(--black) 100%)",padding:"4.5rem 2rem",borderBottom:"1px solid var(--grey3)"}}>
        <div style={{maxWidth:"1100px",margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between",gap:"2rem",flexWrap:"wrap"}}>
          <div style={{display:"flex",alignItems:"center",gap:"1.5rem",flexWrap:"wrap"}}>
            <div style={{width:"84px",height:"84px",borderRadius:"50%",border:"2px solid var(--green-bright)",background:"var(--grey)",display:"flex",alignItems:"center",justifyContent:"center",padding:"0.7rem"}}>
              <img src="/otg-logo-green.png" alt="OTG" style={{width:"100%",height:"100%",objectFit:"contain"}} />
            </div>
            <div>
              <div style={{fontFamily:"'Space Mono',monospace",fontSize:"0.58rem",letterSpacing:"0.35em",color:"var(--green-bright)",marginBottom:"0.4rem"}}>OFFICIAL INSTAGRAM</div>
              <h1 style={{fontFamily:"'Boogaloo',cursive",fontSize:"clamp(2.2rem,5vw,3.4rem)",lineHeight:1,marginBottom:"0.4rem"}}>@o.t.g_ttw</h1>
              <p style={{color:"var(--text-muted)",fontSize:"0.95rem"}}>Wear the Truth. Live the Culture. · Lagos, Nigeria 🇳🇬</p>
            </div>
          </div>
          <div style={{display:"flex",gap:"0.8rem",flexWrap:"wrap"}}>
            <a className="btn btn-green" href="https://instagram.com/o.t.g_ttw" target="_blank" rel="noopener noreferrer">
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
          <a className="btn btn-outline" style={{fontSize:"0.58rem"}} href="https://instagram.com/o.t.g_ttw" target="_blank" rel="noopener noreferrer">
            Open @o.t.g_ttw ↗
          </a>
        </div>

        <div className="ig-grid">
          {posts.map((post, idx) => (
            <a
              key={idx}
              className="ig-card"
              href="https://instagram.com/o.t.g_ttw"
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
            <p style={{color:"var(--text-muted)",fontSize:"0.9rem"}}>Tag <strong style={{color:"var(--white)"}}>@o.t.g_ttw</strong> on Instagram to get featured on our page.</p>
          </div>
          <div style={{display:"flex",gap:"0.8rem",flexWrap:"wrap"}}>
            <a className="btn btn-green" href="https://instagram.com/o.t.g_ttw" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a className="btn btn-outline" href="https://twitter.com/otg_ttw" target="_blank" rel="noopener noreferrer">Twitter / X</a>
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
          <a className="btn btn-green" href="https://instagram.com/o.t.g_ttw" target="_blank" rel="noopener noreferrer">Instagram →</a>
          <a className="btn btn-outline" href="https://wa.me/2348136437912" target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
        </div>
      </div>
    </div>
  );
}

// ── FOOTER ────────────────────────────────────────────────────────────────────
function Footer({ setPage, onSizeGuide, onSupport }) {
  return (
    <footer className="footer">
      <div className="footer-grid">
        <div>
          <div className="footer-brand">
            <img src="/otg-logo-green.png" alt="OTG Logo" />
            <div>OT<span>G</span></div>
          </div>
          <div className="footer-tagline">Wear the Truth. On To God.</div>
          <p style={{color:"var(--text-muted)",fontSize:"0.85rem",marginTop:"1rem",lineHeight:1.6}}>
            Premium streetwear from Lagos, Nigeria.<br/>Est. 2025.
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
          <a className="footer-link" href="https://instagram.com/o.t.g_ttw" target="_blank" rel="noopener noreferrer">Instagram</a>
          <a className="footer-link" href="https://twitter.com/otg_ttw" target="_blank" rel="noopener noreferrer">Twitter / X</a>
          <a className="footer-link" href="https://wa.me/2348136437912" target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a className="footer-link" href="mailto:otgttw.001@gmail.com" target="_blank" rel="noopener noreferrer">Email</a>
        </div>
        <div>
          <div className="footer-col-title">Support</div>
          <span className="footer-link" onClick={() => onSupport("shipping")}>Shipping Info</span>
          <span className="footer-link" onClick={() => onSupport("returns")}>Returns & Exchanges</span>
          <span className="footer-link" onClick={() => onSupport("care")}>Garment Care</span>
          <span className="footer-link" onClick={onSizeGuide}>Size Guide</span>
          <span className="footer-link" onClick={() => onSupport("privacy")}>Privacy & Terms</span>
          <span className="footer-link" onClick={() => window.open("https://wa.me/2348136437912","_blank")}>Contact Us</span>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2025–2026 OTG – On To God. All rights reserved.</span>
        <span>Lagos, Nigeria 🇳🇬</span>
      </div>
    </footer>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────────────────────
function App() {
  const [page, setPage] = useState("home");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [returnOrder, setReturnOrder] = useState(null);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [sizeGuideCategory, setSizeGuideCategory] = useState("unisex");
  const [supportTab, setSupportTab] = useState(null);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2800); };
  const openSizeGuide = (cat) => { setSizeGuideCategory(cat); setSizeGuideOpen(true); };

  const addToCart = (item) => {
    setCart(prev => {
      const idx = prev.findIndex(i => i.id === item.id && i.size === item.size && i.color === item.color);
      if (idx >= 0) { const n = [...prev]; n[idx] = {...n[idx], qty: n[idx].qty + item.qty}; return n; }
      return [...prev, item];
    });
    showToast(`${item.name} added to bag ✦`);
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

  return (
    <>
      <style>{GLOBAL_CSS}</style>

      <Nav page={page} setPage={(p) => { setPage(p); setMobileOpen(false); }} cartCount={cartCount} openCart={() => setCartOpen(true)} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <CartDrawer cart={cart} open={cartOpen} onClose={() => setCartOpen(false)} removeFromCart={removeFromCart} setPage={setPage} />

      <main>
        {page === "home" && <HomePage setPage={setPage} setSelectedProduct={setSelectedProduct} />}
        {page === "shop" && <ShopPage setPage={setPage} setSelectedProduct={setSelectedProduct} />}
        {page === "product" && selectedProduct && <ProductPage product={selectedProduct} addToCart={(item) => { addToCart(item); showToast(`${item.name} added to bag ✦`); }} setPage={setPage} openSizeGuide={openSizeGuide} openSupport={setSupportTab} />}
        {page === "checkout" && <CheckoutPage cart={cart} clearCart={clearCart} setCart={setCart} setPage={setPage} setReturnOrder={setReturnOrder} />}
        {page === "instagram" && <InstagramPage setPage={setPage} />}
        {page === "creators" && <CreatorsPage setPage={setPage} />}
        {page === "about" && <AboutPage />}
      </main>

      {showFooter && <Footer setPage={setPage} onSizeGuide={() => openSizeGuide("unisex")} onSupport={setSupportTab} />}

      <SizeGuideModal open={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} category={sizeGuideCategory} />
      <SupportModal tab={supportTab} setTab={setSupportTab} onClose={() => setSupportTab(null)} />

      <div className={`toast ${toast?"show":""}`}>{toast}</div>
    </>
  );
}

export default App;