
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 5000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

const MAX_QTY_PER_ITEM = 5;

const DATA_DIR = path.join(__dirname, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/assets", express.static(path.join(__dirname, "../assets")));

// --------------------------------------------------
// MENU ITEMS
// --------------------------------------------------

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

// --------------------------------------------------
// ADMIN ACCOUNT SETUP
// --------------------------------------------------

async function ensureAdminAccount() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error("ADMIN_EMAIL or ADMIN_PASSWORD is missing from .env");
  }

  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Admin password must not exceed 72 bytes.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const existing = await pool.query(
    "SELECT id FROM public.users WHERE lower(email) = lower($1)",
    [email]
  );

  if (existing.rows.length > 0) {
    await pool.query(
      `UPDATE public.users
       SET role = 'admin',
           password_hash = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [passwordHash, existing.rows[0].id]
    );
  } else {
    await pool.query(
      `INSERT INTO public.users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')`,
      ["TokenBite Admin", email, passwordHash]
    );
  }

  console.log("TokenBite admin account configured.");
}

// --------------------------------------------------
// TIME HELPERS
// --------------------------------------------------

function getTodayIST() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

// Always uses actual server time in IST.
// Never uses a time submitted by a student.

function getCurrentTimeMinutes() {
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

// --------------------------------------------------
// DAILY STATE MANAGEMENT
// --------------------------------------------------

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
    counters: {
      T: 0,
      A: 0,
      B: 0,
      E: 0,
      X: 0
    },
    sold,
    paused,
    orders: [],
    offlineMode: false,
    expoMode: false
  };
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function saveState(stateObj) {
  ensureDataDir();

  fs.writeFileSync(
    STATE_FILE,
    JSON.stringify(stateObj, null, 2)
  );
}

function archiveState(oldState) {
  ensureDataDir();

  const stamp = `${oldState.date}_${Date.now()}`;

  const archivePath = path.join(
    DATA_DIR,
    `archive_${stamp}.json`
  );

  fs.writeFileSync(
    archivePath,
    JSON.stringify(oldState, null, 2)
  );
}

function loadState() {
  ensureDataDir();

  const today = getTodayIST();

  if (fs.existsSync(STATE_FILE)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(STATE_FILE, "utf8")
      );

      if (parsed.date === today) {
        // Backward compatibility with previous state files.
        if (typeof parsed.expoMode !== "boolean") {
          parsed.expoMode = false;
        }

        if (typeof parsed.offlineMode !== "boolean") {
          parsed.offlineMode = false;
        }

        saveState(parsed);
        return parsed;
      }

      archiveState(parsed);
    } catch (error) {
      console.error("Could not load previous state:", error.message);
    }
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
    state = createFreshDayState(today);
    saveState(state);
  }
}

// --------------------------------------------------
// STOCK MANAGEMENT
// --------------------------------------------------

function getRemaining(item, wave = "W1") {
  if (state.paused[item.id]) {
    return 0;
  }

  if (item.session === "lunch") {
    const cap = wave === "W1"
      ? item.limitW1
      : item.limitW2;

    const used = state.sold[`${item.id}_${wave}`] || 0;

    return Math.max(0, cap - used);
  }

  if (item.limit === null) {
    return Infinity;
  }

  return Math.max(
    0,
    item.limit - (state.sold[item.id] || 0)
  );
}

// --------------------------------------------------
// SESSION AVAILABILITY
// --------------------------------------------------

function isSessionOpen(session) {
  if (state.offlineMode && session !== "express") {
    return {
      open: false,
      reason: "Paused temporarily — canteen is in Offline Mode."
    };
  }

  // Expo Mode bypasses booking hours only.
  // It does NOT bypass stock or Offline Mode.
  if (state.expoMode && session !== "express") {
    return {
      open: true,
      reason: "Expo Demo Mode is active."
    };
  }

  const now = getCurrentTimeMinutes();

  if (session === "tiffin") {
    if (now >= 420 && now < 510) {
      return { open: true };
    }

    return {
      open: false,
      reason: "Tiffin booking is open strictly from 7:00 AM to 8:30 AM IST."
    };
  }

  if (session === "lunch") {
    if (now >= 420 && now < 600) {
      return { open: true };
    }

    return {
      open: false,
      reason: "Lunch booking is open strictly from 7:00 AM to 10:00 AM IST."
    };
  }

  if (session === "snacks") {
    if (now >= 870 && now < 960) {
      return { open: true };
    }

    return {
      open: false,
      reason: "Evening Snacks is open live from 2:30 PM to 4:00 PM IST."
    };
  }

  return { open: true };
}

// --------------------------------------------------
// TOKEN HELPERS
// --------------------------------------------------

function getTokenPrefix(session, wave) {
  if (session === "tiffin") return "T";

  if (session === "lunch") {
    return wave === "W1" ? "A" : "B";
  }

  if (session === "snacks") return "E";

  return "X";
}

// --------------------------------------------------
// AUTHENTICATION
// --------------------------------------------------

const SESSION_COOKIE = "tokenbite_session";
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

function getSessionToken(req) {
  const cookies = req.headers.cookie || "";

  const sessionCookie = cookies
    .split(";")
    .map(cookie => cookie.trim())
    .find(cookie => cookie.startsWith(`${SESSION_COOKIE}=`));

  if (!sessionCookie) return null;

  try {
    return decodeURIComponent(
      sessionCookie.slice(SESSION_COOKIE.length + 1)
    );
  } catch {
    return null;
  }
}

function hashSessionToken(token) {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION_DURATION
};

async function getAuthenticatedUser(req) {
  const token = getSessionToken(req);

  if (!token) return null;

  const tokenHash = hashSessionToken(token);

  const result = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.role
     FROM public.user_sessions s
     JOIN public.users u ON u.id = s.user_id
     WHERE s.token_hash = $1
       AND s.expires_at > NOW()`,
    [tokenHash]
  );

  return result.rows[0] || null;
}

async function requireUser(req, res, next) {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      return res.status(401).json({
        error: "Please log in to continue."
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("Authentication error:", error.message);

    res.status(500).json({
      error: "Authentication service unavailable."
    });
  }
}

async function requireAdmin(req, res, next) {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      return res.status(401).json({
        error: "Please log in first."
      });
    }

    if (user.role !== "admin") {
      return res.status(403).json({
        error: "Admin access only."
      });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("Admin authentication error:", error.message);

    res.status(500).json({
      error: "Admin authentication unavailable."
    });
  }
}

// --------------------------------------------------
// COMMON MIDDLEWARE
// --------------------------------------------------

app.use((req, res, next) => {
  try {
    ensureTodayState();
    next();
  } catch (error) {
    console.error("Daily state error:", error);

    res.status(500).json({
      error: "Server state error."
    });
  }
});

// --------------------------------------------------
// STUDENT REGISTRATION
// --------------------------------------------------

app.post("/api/auth/register", async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      confirmPassword
    } = req.body || {};

    const cleanName = String(fullName || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({
        error: "Enter a valid full name."
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({
        error: "Enter a valid email address."
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        error: "Password must contain at least 8 characters and must not exceed 72 bytes."
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        error: "Passwords do not match."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO public.users
       (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'student')
       RETURNING id, full_name, email, role`,
      [cleanName, cleanEmail, passwordHash]
    );

    res.status(201).json({
      success: true,
      message: "Account created successfully. Please log in.",
      user: result.rows[0]
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        error: "An account with this email already exists."
      });
    }

    console.error("Registration error:", error.message);

    res.status(500).json({
      error: "Registration failed. Please try again."
    });
  }
});

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();

    const password = req.body?.password;

    if (!email || typeof password !== "string") {
      return res.status(400).json({
        error: "Email and password are required."
      });
    }

    const result = await pool.query(
      `SELECT id, full_name, email, password_hash, role
       FROM public.users
       WHERE lower(email) = $1`,
      [email]
    );

    const user = result.rows[0];

    if (
      !user ||
      !(await bcrypt.compare(password, user.password_hash))
    ) {
      return res.status(401).json({
        error: "Incorrect email or password."
      });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(
      Date.now() + SESSION_DURATION
    );

    await pool.query(
      `INSERT INTO public.user_sessions
       (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, tokenHash, expiresAt]
    );

    res.cookie(SESSION_COOKIE, token, cookieOptions);

    res.json({
      success: true,
      message: "Login successful.",
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error("Login error:", error.message);

    res.status(500).json({
      error: "Login failed. Please try again."
    });
  }
});

// --------------------------------------------------
// CHECK LOGIN SESSION
// --------------------------------------------------

app.get("/api/auth/me", async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);

    if (!user) {
      return res.status(401).json({
        authenticated: false
      });
    }

    res.json({
      authenticated: true,
      user
    });
  } catch (error) {
    console.error("Session check error:", error.message);

    res.status(500).json({
      error: "Could not verify login."
    });
  }
});

// --------------------------------------------------
// LOGOUT
// --------------------------------------------------

app.post("/api/auth/logout", async (req, res) => {
  try {
    const token = getSessionToken(req);

    if (token) {
      await pool.query(
        `DELETE FROM public.user_sessions
         WHERE token_hash = $1`,
        [hashSessionToken(token)]
      );
    }

    res.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/"
    });

    res.json({
      success: true,
      message: "Logged out successfully."
    });
  } catch (error) {
    console.error("Logout error:", error.message);

    res.status(500).json({
      error: "Logout failed."
    });
  }
});

// --------------------------------------------------
// HEALTH CHECK
// --------------------------------------------------

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    date: state.date,
    expoMode: state.expoMode
  });
});

// --------------------------------------------------
// PUBLIC MENU AND STOCK STATE
// --------------------------------------------------

app.get("/api/state", requireUser, (req, res) => {
  const remaining = {};

  MENU_ITEMS.forEach(item => {
    if (item.session === "lunch") {
      remaining[`${item.id}_W1`] = getRemaining(item, "W1");
      remaining[`${item.id}_W2`] = getRemaining(item, "W2");
    } else {
      const rem = getRemaining(item);

      remaining[item.id] = Number.isFinite(rem)
        ? rem
        : null;
    }
  });

  res.json({
    date: state.date,
    counters: state.counters,
    sold: state.sold,
    paused: state.paused,
    offlineMode: state.offlineMode,
    expoMode: state.expoMode,
    remaining,
    menu: MENU_ITEMS
  });
});

// --------------------------------------------------
// DEMO QR CHECKOUT
// Testing only. Does not verify real UPI payments.
// --------------------------------------------------

app.post("/api/orders/demo-checkout", requireUser, (req, res) => {
  const {
    name,
    phone,
    wave,
    items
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
    const menuItem = MENU_ITEMS.find(
      item => item.id === entry.id
    );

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

  const primarySession = nonExpressSessions.size === 1
    ? [...nonExpressSessions][0]
    : "express";

  // Server decides availability using actual IST and admin Expo Mode.
  // Student-submitted demoTime is deliberately ignored.
  const sessionStatus = isSessionOpen(primarySession);

  if (!sessionStatus.open) {
    return res.status(403).json({
      error: sessionStatus.reason
    });
  }

  // Check available stock before confirming the order.
  for (const [itemId, qty] of quantityByItem) {
    const menuItem = MENU_ITEMS.find(
      item => item.id === itemId
    );

    const remaining = getRemaining(
      menuItem,
      selectedWave
    );

    if (qty > remaining) {
      return res.status(409).json({
        error: `Only ${remaining} left for ${menuItem.name}.`
      });
    }
  }

  // Generate the next order identifier.
  const prefix = getTokenPrefix(
    primarySession,
    selectedWave
  );

  state.counters[prefix] += 1;

  const tokenNum = String(
    state.counters[prefix]
  ).padStart(3, "0");

  const token = `${prefix}-${tokenNum}`;

  // Update sold stock.
  validatedItems.forEach(entry => {
    if (entry.session === "lunch") {
      const key = `${entry.id}_${selectedWave}`;

      state.sold[key] =
        (state.sold[key] || 0) + entry.qty;
    } else {
      state.sold[entry.id] =
        (state.sold[entry.id] || 0) + entry.qty;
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
    wave: primarySession === "lunch"
      ? selectedWave
      : null,
    items: validatedItems.map(entry =>
      `${entry.qty}× ${entry.name}${entry.variant ? ` (${entry.variant})` : ""}`
    ),
    total,
    paymentId: `DEMO-${Date.now()}`,
    paymentMode: "DEMO",
    expoModeAtOrder: state.expoMode,
    collected: false,
    time: formatClockLabel(getCurrentTimeMinutes())
  };

  state.orders.unshift(order);
  saveState(state);

  return res.json({
    success: true,
    order
  });
});

// --------------------------------------------------
// KITCHEN DASHBOARD
// --------------------------------------------------

app.get("/api/kitchen/state", requireAdmin, (req, res) => {
  res.json(state);
});

// --------------------------------------------------
// EXPO MODE ON / OFF
// ADMIN ONLY
// --------------------------------------------------

app.post("/api/kitchen/expo", requireAdmin, (req, res) => {
  if (typeof req.body?.expoMode !== "boolean") {
    return res.status(400).json({
      error: "expoMode must be true or false."
    });
  }

  state.expoMode = req.body.expoMode;

  saveState(state);

  res.json({
    success: true,
    expoMode: state.expoMode,
    message: state.expoMode
      ? "Expo Demo Mode enabled."
      : "Expo Demo Mode disabled."
  });
});

// --------------------------------------------------
// COLLECT ORDER
// --------------------------------------------------

app.post("/api/kitchen/collect/:token", requireAdmin, (req, res) => {
  const target = state.orders.find(
    order => order.token === req.params.token
  );

  if (!target) {
    return res.status(404).json({
      error: "Token not found."
    });
  }

  target.collected = true;
  saveState(state);

  res.json({
    ok: true,
    order: target
  });
});

// --------------------------------------------------
// WALK-IN STOCK
// --------------------------------------------------

app.post("/api/kitchen/walkin", requireAdmin, (req, res) => {
  const { itemId, wave } = req.body || {};

  const item = MENU_ITEMS.find(
    menuItem => menuItem.id === itemId
  );

  if (!item) {
    return res.status(404).json({
      error: "Item not found."
    });
  }

  if (item.session === "lunch") {
    const selectedWave = wave === "W2" ? "W2" : "W1";
    const key = `${item.id}_${selectedWave}`;

    state.sold[key] = (state.sold[key] || 0) + 1;
  } else {
    state.sold[item.id] =
      (state.sold[item.id] || 0) + 1;
  }

  saveState(state);

  res.json({
    ok: true,
    sold: state.sold
  });
});

// --------------------------------------------------
// PAUSE / UNPAUSE ITEM
// --------------------------------------------------

app.post("/api/kitchen/pause", requireAdmin, (req, res) => {
  const { itemId } = req.body || {};

  const item = MENU_ITEMS.find(
    menuItem => menuItem.id === itemId
  );

  if (!item) {
    return res.status(404).json({
      error: "Item not found."
    });
  }

  state.paused[item.id] = !state.paused[item.id];

  saveState(state);

  res.json({
    ok: true,
    paused: state.paused
  });
});

// --------------------------------------------------
// OFFLINE MODE
// --------------------------------------------------

app.post("/api/kitchen/offline", requireAdmin, (req, res) => {
  state.offlineMode = Boolean(
    req.body && req.body.offlineMode
  );

  saveState(state);

  res.json({
    ok: true,
    offlineMode: state.offlineMode
  });
});

// --------------------------------------------------
// MANUAL DAILY RESET
// --------------------------------------------------

app.post("/api/kitchen/reset", requireAdmin, (req, res) => {
  archiveState(state);

  state = createFreshDayState(getTodayIST());

  saveState(state);

  res.json({
    ok: true,
    state
  });
});

// --------------------------------------------------
// START SERVER
// --------------------------------------------------

async function startServer() {
  try {
    await ensureAdminAccount();

    app.listen(PORT, () => {
      console.log(
        `TokenBite V2 server running on port ${PORT}`
      );
    });
  } catch (error) {
    console.error(
      "Server startup failed:",
      error.message
    );

    process.exit(1);
  }
}

startServer();
