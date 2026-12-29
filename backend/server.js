require("dotenv").config();
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const Razorpay = require("razorpay");

const app = express();
const PORT = process.env.PORT || 5000;
const KITCHEN_PIN = process.env.KITCHEN_PIN || "4826";
const MAX_QTY_PER_ITEM = 5;
const TIFFIN_TOKEN_CAP = 50;
const HOLD_TTL_MS = 3 * 60 * 1000;

const DATA_DIR = path.join(__dirname, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/assets", express.static(path.join(__dirname, "../assets")));

const MENU_ITEMS = [
  { id: "idly", session: "tiffin", name: "Idly", serving: "4 pcs", unit: "idlies", unitCount: 4, price: 30, veg: true, limit: 70 },
  { id: "morning_bajji", session: "tiffin", name: "Mysore Bajji", serving: "4 pcs", unit: "bajjis", unitCount: 4, price: 40, veg: true, limit: 70 },
  { id: "coffee", session: "tiffin", name: "Coffee", serving: "150 ml", unit: "cups", unitCount: 1, price: 10, veg: true, limit: 70 },

  { id: "veg_fr", session: "lunch", name: "Veg Fried Rice", serving: "1 plate", unit: "plates", unitCount: 1, price: 80, veg: true, limitW1: 34, limitW2: 16 },
  { id: "nv_fr", session: "lunch", name: "Non-Veg Fried Rice", serving: "1 plate", unit: "plates", unitCount: 1, price: 100, veg: false, limitW1: 67, limitW2: 33 },
  { id: "nv_biryani", session: "lunch", name: "Non-Veg Biryani", serving: "1 plate", unit: "plates", unitCount: 1, price: 120, veg: false, limitW1: 40, limitW2: 20 },
  { id: "meals", session: "lunch", name: "Meals", serving: "1 plate", unit: "plates", unitCount: 1, price: 80, veg: true, limitW1: 67, limitW2: 33 },
  { id: "chapati", session: "lunch", name: "Chapati", serving: "1 pc + curry", unit: "chapatis + curry", unitCount: 1, price: 40, veg: true, limitW1: 40, limitW2: 20 },

  { id: "evening_bajji", session: "snacks", name: "Evening Bajji", serving: "4 pcs", unit: "bajjis", unitCount: 4, price: 40, veg: true, limit: 20 },
  { id: "samosa", session: "snacks", name: "Samosa", serving: "1 pc", unit: "pcs", unitCount: 1, price: 20, veg: true, limit: 45 },
  { id: "fries", session: "snacks", name: "French Fries", serving: "1 plate", unit: "plates", unitCount: 1, price: 40, veg: true, limit: null, note: "Made fresh · ~5–10 min" },

  { id: "thumsup", session: "express", name: "Thums Up", serving: "1 bottle", unit: "bottles", unitCount: 1, price: 20, veg: true, limit: 150 },
  { id: "ice_cream", session: "express", name: "Ice Cream", serving: "1 scoop/cup", unit: "cups", unitCount: 1, price: 40, veg: true, limit: null, variants: ["Pista", "Chocolate", "Black Currant"], note: "Pulled fresh on scan" },
  { id: "kurkure", session: "express", name: "Kurkure", serving: "1 packet", unit: "packets", unitCount: 1, price: 20, veg: true, limit: null },
  { id: "5star", session: "express", name: "5 Star", serving: "1 bar", unit: "bars", unitCount: 1, price: 20, veg: true, limit: null },
  { id: "snickers", session: "express", name: "Snickers", serving: "1 bar", unit: "bars", unitCount: 1, price: 20, veg: true, limit: null },
  { id: "dairymilk", session: "express", name: "Dairy Milk", serving: "1 bar", unit: "bars", unitCount: 1, price: 20, veg: true, limit: null },
  { id: "choco_roll", session: "express", name: "Choco Roll", serving: "1 pc", unit: "pcs", unitCount: 1, price: 5, veg: true, limit: null }
];

const pendingHolds = new Map();

function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
  if (!keyId || !keySecret || keyId.includes("REPLACE_WITH") || keySecret.includes("REPLACE_WITH")) {
    return null;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

function getTodayIST() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function getCurrentTimeMinutes(demoTime) {
  if (demoTime && demoTime !== "real" && /^\d{2}:\d{2}$/.test(demoTime)) {
    const [hh, mm] = demoTime.split(":").map(Number);
    return hh * 60 + mm;
  }
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date()).split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function formatClockLabel(mins) {
  const h24 = Math.floor(mins / 60);
  const m = String(mins % 60).padStart(2, "0");
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 || 12;
  return `${h12}:${m} ${suffix} IST`;
}

function createFreshDayState(dateStr) {
  const sold = {};
  const paused = {};
  MENU_ITEMS.forEach(item => {
    if (item.session === "lunch") {
      sold[`${item.id}_W1`] = 0;
      sold[`${item.id}_W2`] = 0;
    } else {
      sold[item.id] = 0;
    }
    paused[item.id] = false;
  });
  return {
    date: dateStr,
    counters: { T: 0, A: 0, B: 0, E: 0, X: 0 },
    sold,
    paused,
    orders: [],
    offlineMode: false
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function saveState(stateObj) {
  ensureDataDir();
  fs.writeFileSync(STATE_FILE, JSON.stringify(stateObj, null, 2));
}

function archiveState(oldState) {
  ensureDataDir();
  const stamp = `${oldState.date}_${Date.now()}`;
  const archivePath = path.join(DATA_DIR, `archive_${stamp}.json`);
  fs.writeFileSync(archivePath, JSON.stringify(oldState, null, 2));
}

function loadState() {
  ensureDataDir();
  const today = getTodayIST();
  if (fs.existsSync(STATE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
      if (parsed.date === today) return parsed;
      archiveState(parsed);
    } catch (_) {}
  }
  const fresh = createFreshDayState(today);
  saveState(fresh);
  return fresh;
}

let state = loadState();

function ensureTodayState() {
  const today = getTodayIST();
  if (state.date !== today) {
    archiveState(state);
    pendingHolds.clear();
    state = createFreshDayState(today);
    saveState(state);
  }
}

function cleanExpiredHolds() {
  const now = Date.now();
  for (const [orderId, hold] of pendingHolds.entries()) {
    if (now > hold.expiresAt) {
      pendingHolds.delete(orderId);
    }
  }
}

function getHeldQty(item, wave) {
  cleanExpiredHolds();
  let total = 0;
  for (const hold of pendingHolds.values()) {
    hold.items.forEach(entry => {
      if (entry.id !== item.id) return;
      if (item.session === "lunch" && hold.wave !== wave) return;
      total += entry.qty;
    });
  }
  return total;
}

function getHeldTiffinTokens() {
  cleanExpiredHolds();
  let count = 0;
  for (const hold of pendingHolds.values()) {
    if (hold.prefix === "T") count += 1;
  }
  return count;
}

function getRemaining(item, wave = "W1") {
  if (state.paused[item.id]) return 0;
  if (item.limit === null && item.limitW1 === undefined) return Infinity;
  const held = getHeldQty(item, wave);
  if (item.session === "lunch") {
    const cap = wave === "W1" ? item.limitW1 : item.limitW2;
    const used = state.sold[`${item.id}_${wave}`] || 0;
    return Math.max(0, cap - used - held);
  }
  return Math.max(0, item.limit - (state.sold[item.id] || 0) - held);
}

function isSessionOpen(session, demoTime, simulateHighTiffin) {
  if (state.offlineMode && session !== "express") {
    return { open: false, reason: "Paused temporarily — canteen is in Offline Mode." };
  }
  const now = getCurrentTimeMinutes(demoTime);
  if (session === "tiffin") {
    const baseTokens = simulateHighTiffin ? Math.max(state.counters.T, 48) : state.counters.T;
    const totalUsed = baseTokens + getHeldTiffinTokens();
    if (totalUsed >= TIFFIN_TOKEN_CAP) {
      return { open: false, reason: "Tiffin closed — all 50/50 morning tokens claimed or held." };
    }
    if (now >= 420 && now < 510) return { open: true };
    return { open: false, reason: "Tiffin booking is open strictly from 7:00 AM to 8:30 AM IST." };
  }
  if (session === "lunch") {
    if (now >= 420 && now < 600) return { open: true };
    return { open: false, reason: "Lunch booking is open strictly from 7:00 AM to 10:00 AM IST." };
  }
  if (session === "snacks") {
    if (now >= 870 && now < 960) return { open: true };
    return { open: false, reason: "Evening Snacks is open live from 2:30 PM to 4:00 PM IST." };
  }
  return { open: true };
}

function getTokenPrefix(session, wave) {
  if (session === "tiffin") return "T";
  if (session === "lunch") return wave === "W1" ? "A" : "B";
  if (session === "snacks") return "E";
  return "X";
}

function requireKitchenPin(req, res, next) {
  const pin = req.headers["x-kitchen-pin"];
  if (!pin || pin !== KITCHEN_PIN) {
    return res.status(401).json({ error: "Invalid Shopkeeper PIN." });
  }
  next();
}

app.use((req, res, next) => {
  ensureTodayState();
  cleanExpiredHolds();
  next();
});

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    date: state.date,
    razorpayConfigured: Boolean(getRazorpayClient()),
    activeHolds: pendingHolds.size
  });
});

app.get("/api/state", (req, res) => {
  const remaining = {};
  MENU_ITEMS.forEach(item => {
    if (item.session === "lunch") {
      remaining[`${item.id}_W1`] = getRemaining(item, "W1");
      remaining[`${item.id}_W2`] = getRemaining(item, "W2");
    } else {
      const rem = getRemaining(item);
      remaining[item.id] = Number.isFinite(rem) ? rem : null;
    }
  });
  res.json({
    date: state.date,
    counters: state.counters,
    sold: state.sold,
    paused: state.paused,
    offlineMode: state.offlineMode,
    remaining,
    menu: MENU_ITEMS
  });
});


// DEMO QR CHECKOUT — for project testing only.
// This does not verify or collect real UPI payments.
app.post("/api/orders/demo-checkout", (req, res) => {
  const {
    name,
    phone,
    wave,
    items,
    demoTime,
    simulateHighTiffin
  } = req.body || {};

  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone || "").trim();
  const selectedWave = wave === "W2" ? "W2" : "W1";

  if (cleanName.length < 2) {
    return res.status(400).json({
      error: "Please enter a valid student name."
    });
  }

  if (!/^\d{10}$/.test(cleanPhone)) {
    return res.status(400).json({
      error: "Please enter a valid 10-digit mobile number."
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      error: "Your cart is empty."
    });
  }

  const quantityByItem = new Map();
  const validatedItems = [];
  const nonExpressSessions = new Set();

  for (const entry of items) {
    const menuItem = MENU_ITEMS.find(m => m.id === entry.id);
    const qty = Number(entry.qty);

    if (
      !menuItem ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > MAX_QTY_PER_ITEM
    ) {
      return res.status(400).json({
        error: "Invalid item or quantity."
      });
    }

    const combinedQty =
      (quantityByItem.get(menuItem.id) || 0) + qty;

    if (combinedQty > MAX_QTY_PER_ITEM) {
      return res.status(400).json({
        error: `Maximum ${MAX_QTY_PER_ITEM} allowed for ${menuItem.name}.`
      });
    }

    quantityByItem.set(menuItem.id, combinedQty);

    if (menuItem.session !== "express") {
      nonExpressSessions.add(menuItem.session);
    }

    validatedItems.push({
      id: menuItem.id,
      name: menuItem.name,
      session: menuItem.session,
      price: menuItem.price,
      qty,
      variant: entry.variant || null
    });
  }

  if (nonExpressSessions.size > 1) {
    return res.status(400).json({
      error: "Book Tiffin, Lunch, and Snacks separately."
    });
  }

  const primarySession =
    nonExpressSessions.size === 1
      ? [...nonExpressSessions][0]
      : "express";

  const sessionStatus = isSessionOpen(
    primarySession,
    demoTime,
    Boolean(simulateHighTiffin)
  );

  if (!sessionStatus.open) {
    return res.status(403).json({
      error: sessionStatus.reason
    });
  }

  // Validate combined quantities against available stock.
  for (const [itemId, qty] of quantityByItem) {
    const menuItem = MENU_ITEMS.find(m => m.id === itemId);
    const remaining = getRemaining(menuItem, selectedWave);

    if (qty > remaining) {
      return res.status(409).json({
        error: `Only ${remaining} left for ${menuItem.name}.`
      });
    }
  }

  const prefix = getTokenPrefix(primarySession, selectedWave);

  if (prefix === "T") {
    const used = simulateHighTiffin
      ? Math.max(state.counters.T, 48)
      : state.counters.T;

    if (used >= TIFFIN_TOKEN_CAP) {
      return res.status(409).json({
        error: "All morning tokens have been claimed."
      });
    }

    state.counters.T = used + 1;
  } else {
    state.counters[prefix] += 1;
  }

  const tokenNum = String(state.counters[prefix]).padStart(3, "0");
  const token = `${prefix}-${tokenNum}`;

  validatedItems.forEach(entry => {
    if (entry.session === "lunch") {
      const key = `${entry.id}_${selectedWave}`;
      state.sold[key] = (state.sold[key] || 0) + entry.qty;
    } else {
      state.sold[entry.id] = (state.sold[entry.id] || 0) + entry.qty;
    }
  });

  const total = validatedItems.reduce(
    (sum, entry) => sum + entry.price * entry.qty,
    0
  );

  const order = {
    token,
    prefix,
    name: cleanName,
    phone: cleanPhone,
    last4: cleanPhone.slice(-4),
    session: primarySession,
    wave: primarySession === "lunch" ? selectedWave : null,
    items: validatedItems.map(entry =>
      `${entry.qty}× ${entry.name}${entry.variant ? ` (${entry.variant})` : ""}`
    ),
    total,
    paymentId: `DEMO-${Date.now()}`,
    collected: false,
    time: formatClockLabel(getCurrentTimeMinutes(demoTime))
  };

  state.orders.unshift(order);
  saveState(state);

  return res.json({
    success: true,
    order
  });
});


app.post("/api/orders/create-payment", async (req, res) => {
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    return res.status(500).json({ error: "Razorpay Test keys are missing in backend/.env." });
  }

  const { name, phone, wave, items, demoTime, simulateHighTiffin } = req.body || {};
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone || "").trim();
  const selectedWave = wave === "W2" ? "W2" : "W1";

  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ error: "Please enter a valid student name." });
  }
  if (!/^\d{10}$/.test(cleanPhone)) {
    return res.status(400).json({ error: "Please enter a valid 10-digit mobile number." });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Your cart is empty." });
  }

const validatedItems = [];
const nonExpressSessions = new Set();
const quantityByItem = new Map();

for (const entry of items) {
  const menuItem = MENU_ITEMS.find(m => m.id === entry.id);
  const qty = Number(entry.qty);

  if (
    !menuItem ||
    !Number.isInteger(qty) ||
    qty < 1 ||
    qty > MAX_QTY_PER_ITEM
  ) {
    return res.status(400).json({
      error: `Invalid item or quantity (max ${MAX_QTY_PER_ITEM} per item).`
    });
  }

  // Count all quantities of the same menu item.
  const totalQty = (quantityByItem.get(menuItem.id) || 0) + qty;

  if (totalQty > MAX_QTY_PER_ITEM) {
    return res.status(400).json({
      error: `Maximum ${MAX_QTY_PER_ITEM} allowed for ${menuItem.name}.`
    });
  }

  quantityByItem.set(menuItem.id, totalQty);

  if (menuItem.session !== "express") {
    nonExpressSessions.add(menuItem.session);
  }

  validatedItems.push({
    id: menuItem.id,
    name: menuItem.name,
    session: menuItem.session,
    price: menuItem.price,
    qty,
    variant: entry.variant || null
  });
}

// Check available stock using the combined quantity.
for (const [itemId, totalQty] of quantityByItem) {
  const menuItem = MENU_ITEMS.find(m => m.id === itemId);
  const rem = getRemaining(menuItem, selectedWave);

  if (totalQty > rem) {
    return res.status(409).json({
      error: `Only ${rem} left for ${menuItem.name}.`
    });
  }
}


  if (nonExpressSessions.size > 1) {
    return res.status(400).json({ error: "Please book Tiffin, Lunch, and Snacks in separate orders." });
  }

  const primarySession = nonExpressSessions.size === 1 ? [...nonExpressSessions][0] : "express";
  const status = isSessionOpen(primarySession, demoTime, Boolean(simulateHighTiffin));
  if (!status.open) {
    return res.status(403).json({ error: status.reason });
  }

  const totalRupees = validatedItems.reduce((sum, e) => sum + e.price * e.qty, 0);
  const amountPaise = totalRupees * 100;
  const prefix = getTokenPrefix(primarySession, selectedWave);

  try {
    const rzpOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `tb_${Date.now()}`,
      notes: {
        studentName: cleanName,
        session: primarySession,
        wave: primarySession === "lunch" ? selectedWave : "NA"
      }
    });

    pendingHolds.set(rzpOrder.id, {
      orderId: rzpOrder.id,
      name: cleanName,
      phone: cleanPhone,
      session: primarySession,
      wave: primarySession === "lunch" ? selectedWave : null,
      prefix,
      items: validatedItems,
      total: totalRupees,
      demoTime: demoTime || "real",
      simulateHighTiffin: Boolean(simulateHighTiffin),
      expiresAt: Date.now() + HOLD_TTL_MS
    });

    return res.json({
      keyId: process.env.RAZORPAY_KEY_ID,
      orderId: rzpOrder.id,
      amount: amountPaise,
      currency: "INR",
      totalRupees,
      expiresInSec: HOLD_TTL_MS / 1000
    });
  } catch (err) {
    return res.status(502).json({ error: "Failed to create Razorpay order.", details: err.message });
  }
});

app.post("/api/orders/verify-payment", (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: "Missing Razorpay payment fields." });
  }

  const hold = pendingHolds.get(razorpay_order_id);
  if (!hold) {
    return res.status(410).json({ error: "Order hold expired or already processed." });
  }

  const expectedSig = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  const valid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

  if (!valid) {
    return res.status(400).json({ error: "Payment signature verification failed." });
  }

  if (hold.prefix === "T") {
    const base = hold.simulateHighTiffin ? Math.max(state.counters.T, 48) : state.counters.T;
    state.counters.T = base + 1;
  } else {
    state.counters[hold.prefix] += 1;
  }

  const tokenNum = String(state.counters[hold.prefix]).padStart(3, "0");
  const token = `${hold.prefix}-${tokenNum}`;

  hold.items.forEach(entry => {
    if (entry.session === "lunch") {
      const key = `${entry.id}_${hold.wave}`;
      state.sold[key] = (state.sold[key] || 0) + entry.qty;
    } else {
      state.sold[entry.id] = (state.sold[entry.id] || 0) + entry.qty;
    }
  });

  const order = {
    token,
    prefix: hold.prefix,
    name: hold.name,
    phone: hold.phone,
    last4: hold.phone.slice(-4),
    session: hold.session,
    wave: hold.wave,
    items: hold.items.map(e => `${e.qty}× ${e.name}${e.variant ? ` (${e.variant})` : ""}`),
    total: hold.total,
    paymentId: razorpay_payment_id,
    razorpayOrderId: razorpay_order_id,
    collected: false,
    time: formatClockLabel(getCurrentTimeMinutes(hold.demoTime))
  };

  state.orders.unshift(order);
  pendingHolds.delete(razorpay_order_id);
  saveState(state);

  return res.json({ success: true, order });
});

app.post("/api/kitchen/login", (req, res) => {
  const { pin } = req.body || {};
  if (String(pin || "") === KITCHEN_PIN) {
    return res.json({ ok: true });
  }
  return res.status(401).json({ error: "Incorrect PIN." });
});

app.get("/api/kitchen/state", requireKitchenPin, (req, res) => {
  res.json({
    ...state,
    activeHolds: pendingHolds.size
  });
});

app.post("/api/kitchen/collect/:token", requireKitchenPin, (req, res) => {
  const target = state.orders.find(o => o.token === req.params.token);
  if (!target) return res.status(404).json({ error: "Token not found." });
  target.collected = true;
  saveState(state);
  res.json({ ok: true, order: target });
});

app.post("/api/kitchen/walkin", requireKitchenPin, (req, res) => {
  const { itemId, wave } = req.body || {};
  const item = MENU_ITEMS.find(m => m.id === itemId);
  if (!item) return res.status(404).json({ error: "Item not found." });
  if (item.session === "lunch") {
    const w = wave === "W2" ? "W2" : "W1";
    const key = `${item.id}_${w}`;
    state.sold[key] = (state.sold[key] || 0) + 1;
  } else {
    state.sold[item.id] = (state.sold[item.id] || 0) + 1;
  }
  saveState(state);
  res.json({ ok: true, sold: state.sold });
});

app.post("/api/kitchen/pause", requireKitchenPin, (req, res) => {
  const { itemId } = req.body || {};
  const item = MENU_ITEMS.find(m => m.id === itemId);
  if (!item) return res.status(404).json({ error: "Item not found." });
  state.paused[item.id] = !state.paused[item.id];
  saveState(state);
  res.json({ ok: true, paused: state.paused });
});

app.post("/api/kitchen/offline", requireKitchenPin, (req, res) => {
  state.offlineMode = Boolean(req.body && req.body.offlineMode);
  saveState(state);
  res.json({ ok: true, offlineMode: state.offlineMode });
});

app.post("/api/kitchen/reset", requireKitchenPin, (req, res) => {
  archiveState(state);
  pendingHolds.clear();
  state = createFreshDayState(getTodayIST());
  saveState(state);
  res.json({ ok: true, state });
});

app.listen(PORT, () => {
  console.log(`TokenBite V2 server running on http://localhost:${PORT}`);
});
