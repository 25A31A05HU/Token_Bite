const MAX_QTY_PER_ITEM = 5;
const STORAGE_KEY = "tokenbite_v1_state";
const API_BASE =
  window.location.protocol === "file:" || window.location.port === "5500"
    ? "http://localhost:5000"
    : "";

const IMG_BASE =
  window.location.protocol === "file:" || window.location.port === "5500"
    ? "../assets"
    : "/assets";

const MENU_ITEMS = [
  { id: "idly", session: "tiffin", name: "Idly", serving: "4 pcs", unit: "idlies", unitCount: 4, price: 30, veg: true, limit: 70, img: "idly" },
  { id: "morning_bajji", session: "tiffin", name: "Mysore Bajji", serving: "4 pcs", unit: "bajjis", unitCount: 4, price: 40, veg: true, limit: 70, img: "mysore_bajji" },
  { id: "coffee", session: "tiffin", name: "Coffee", serving: "150 ml", unit: "cups", unitCount: 1, price: 10, veg: true, limit: 70, img: "coffee" },

  { id: "veg_fr", session: "lunch", name: "Veg Fried Rice", serving: "1 plate", unit: "plates", unitCount: 1, price: 80, veg: true, limitW1: 34, limitW2: 16, img: "veg_fried_rice" },
  { id: "nv_fr", session: "lunch", name: "Non-Veg Fried Rice", serving: "1 plate", unit: "plates", unitCount: 1, price: 100, veg: false, limitW1: 67, limitW2: 33, img: "nonveg_fried_rice" },
  { id: "nv_biryani", session: "lunch", name: "Non-Veg Biryani", serving: "1 plate", unit: "plates", unitCount: 1, price: 120, veg: false, limitW1: 40, limitW2: 20, img: "nonveg_biryani" },
  { id: "meals", session: "lunch", name: "Meals", serving: "1 plate", unit: "plates", unitCount: 1, price: 80, veg: true, limitW1: 67, limitW2: 33, img: "meals" },
  { id: "chapati", session: "lunch", name: "Chapati", serving: "1 pc + curry", unit: "chapatis + curry", unitCount: 1, price: 40, veg: true, limitW1: 40, limitW2: 20, img: "chapati" },

  { id: "evening_bajji", session: "snacks", name: "Challa Bajji", serving: "10 pcs", unit: "bajjis", unitCount: 10, price: 40, veg: true, limit: 20, img: "challa_bajji" },
  { id: "samosa", session: "snacks", name: "Samosa", serving: "1 pc", unit: "pcs", unitCount: 1, price: 20, veg: true, limit: 45, img: "samosa" },
  { id: "fries", session: "snacks", name: "French Fries", serving: "1 plate", unit: "plates", unitCount: 1, price: 40, veg: true, limit: null, note: "Made fresh · ~5–10 min", img: "french_fries" },

  { id: "thumsup", session: "express", name: "Thums Up", serving: "1 bottle", unit: "bottles", unitCount: 1, price: 20, veg: true, limit: 150, img: "thumsup" },
  {
    id: "ice_cream",
    session: "express",
    name: "Ice Cream",
    serving: "1 cone",
    unit: "cones",
    unitCount: 1,
    price: 40,
    veg: true,
    limit: null,
    variants: ["Pista", "Chocolate", "Black Currant"],
    variantImgs: {
      Pista: "pista_icecream",
      Chocolate: "chocolate_icecream",
      "Black Currant": "blackcurrant_icecream"
    },
    note: "Pulled fresh on scan",
    img: "pista_icecream"
  },
  { id: "kurkure", session: "express", name: "Kurkure", serving: "1 packet", unit: "packets", unitCount: 1, price: 20, veg: true, limit: null, img: "kurkure" },
  { id: "5star", session: "express", name: "5 Star", serving: "1 bar", unit: "bars", unitCount: 1, price: 20, veg: true, limit: null, img: "5star" },
  { id: "snickers", session: "express", name: "Snickers", serving: "1 bar", unit: "bars", unitCount: 1, price: 20, veg: true, limit: null, img: "snickers" },
  { id: "dairymilk", session: "express", name: "Dairy Milk", serving: "1 bar", unit: "bars", unitCount: 1, price: 20, veg: true, limit: null, img: "dairymilk" },
  { id: "choco_roll", session: "express", name: "Choco Roll", serving: "1 pc", unit: "pcs", unitCount: 1, price: 5, veg: true, limit: null, img: "choco_roll" }
];

let currentSession = "tiffin";
let currentWave = "W1";
let vegOnly = false;
let selectedIceCream = "Pista";
let cart = {};
let kitchenUnlocked = false;
let backendOnline = false;

let currentUser = null;
let authChecking = true;
let serverRemaining = null;
let state = loadLocalState();

function ensureModeBadge() {
  let badge = document.getElementById("modeStatusBadge");
  if (!badge) {
    const bar = document.querySelector(".demo-bar");
    if (!bar) return null;
    badge = document.createElement("span");
    badge.id = "modeStatusBadge";
    badge.style.marginLeft = "auto";
    badge.style.fontWeight = "700";
    badge.style.padding = "3px 10px";
    badge.style.borderRadius = "999px";
    badge.style.fontSize = "0.76rem";
    bar.appendChild(badge);
  }
  return badge;
}

function updateModeBadge() {
  const badge = ensureModeBadge();
  if (!badge) return;
  if (backendOnline) {
    badge.textContent = "V2 Live · Demo QR Mode";
    badge.style.background = "#16a34a";
    badge.style.color = "#ffffff";
  } else {
    badge.textContent = "V1 Offline · Demo QR Mode";
    badge.style.background = "#475569";
    badge.style.color = "#f8fafc";
  }
}

function getTodayIST() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

function getCurrentTimeMinutes() {
  const demoClock = document.getElementById("demoClockSelect");
  const demoVal = demoClock ? demoClock.value : "real";
  if (demoVal !== "real") {
    const [hh, mm] = demoVal.split(":").map(Number);
    return hh * 60 + mm;
  }
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(new Date()).split(":");
  return (Number(parts[0]) % 24) * 60 + Number(parts[1]);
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
    offlineMode: false,
    expoMode: false
  };
}

function loadLocalState() {
  const today = getTodayIST();
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.date === today) return parsed;
    } catch (_) {}
  }
  const fresh = createFreshDayState(today);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

function saveLocalState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

async function checkBackendHealth() {
  try {
    const res = await fetch(`${API_BASE}/api/health`);
    if (!res.ok) throw new Error("Unhealthy");
    const data = await res.json();
    backendOnline = Boolean(data.ok);
  } catch (_) {
    backendOnline = false;
    serverRemaining = null;
  }
  updateModeBadge();
}



function showAuthView() {
  document.getElementById("authView").style.display = "block";
  document.getElementById("studentView").style.display = "none";
  document.getElementById("kitchenView").style.display = "none";

  const account = document.getElementById("studentAccountActions");
  if (account) account.remove();
}

function showStudentApp() {
  document.getElementById("authView").style.display = "none";
  document.getElementById("studentView").style.display = "block";
  document.getElementById("kitchenView").style.display = "none";

  kitchenUnlocked = false;
  renderStudent();
  addStudentAccountControls();
}

function showAdminApp() {
  document.getElementById("authView").style.display = "none";
  document.getElementById("studentView").style.display = "none";
  document.getElementById("kitchenView").style.display = "block";

  kitchenUnlocked = true;

  document.getElementById("kitchenDashboard").style.display = "block";

  addStudentAccountControls();
  syncKitchenState();
}

function addStudentAccountControls() {
  const topbar = document.querySelector(".topbar-actions");
  if (!topbar || !currentUser) return;

  let account = document.getElementById("studentAccountActions");

  if (!account) {
    account = document.createElement("div");
    account.id = "studentAccountActions";
    account.style.display = "flex";
    account.style.alignItems = "center";
    account.style.gap = "8px";
    topbar.appendChild(account);
  }

  account.innerHTML = "";

  const name = document.createElement("span");
  name.textContent =
    `${currentUser.full_name} (${currentUser.role === "admin" ? "Admin" : "User"})`;

  account.appendChild(name);

  const logout = document.createElement("button");
  logout.type = "button";
  logout.className = "secondary-btn";
  logout.textContent = "Logout";
  logout.addEventListener("click", logoutStudent);

  account.appendChild(logout);
}

function switchAuthForm(mode) {
  const login = mode === "login";

  document.getElementById("loginForm").style.display =
    login ? "block" : "none";

  document.getElementById("registerForm").style.display =
    login ? "none" : "block";

  document.getElementById("btnShowLogin").classList.toggle("active", login);
  document.getElementById("btnShowRegister").classList.toggle("active", !login);
}

async function logoutStudent() {
  try {
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: "POST",
      credentials: "same-origin"
    });
  } catch (error) {
    console.error("Logout error:", error);
  }
currentUser = null;
cart = {};
kitchenUnlocked = false;

  const account = document.getElementById("studentAccountActions");
  if (account) account.remove();

  showAuthView();
}

document.getElementById("btnShowLogin").addEventListener("click", () => {
  switchAuthForm("login");
});

document.getElementById("btnShowRegister").addEventListener("click", () => {
  switchAuthForm("register");
});

document.getElementById("registerForm").addEventListener("submit", async e => {
  e.preventDefault();

  const errorBox = document.getElementById("registerError");
  errorBox.textContent = "Creating account...";

  try {
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        fullName: document.getElementById("registerName").value.trim(),
        email: document.getElementById("registerEmail").value.trim(),
        password: document.getElementById("registerPassword").value,
        confirmPassword: document.getElementById("confirmPassword").value
      })
    });

    const data = await res.json();

    if (!res.ok) {
      errorBox.textContent = data.error || "Registration failed.";
      return;
    }

    document.getElementById("loginEmail").value =
      document.getElementById("registerEmail").value.trim();

    document.getElementById("loginPassword").value = "";
    document.getElementById("registerForm").reset();

    switchAuthForm("login");
    document.getElementById("loginError").textContent =
      "Account created! Please log in.";

  } catch (error) {
    errorBox.textContent = "Cannot connect to TokenBite server.";
  }
});

document.getElementById("loginForm").addEventListener("submit", async e => {
  e.preventDefault();

  const errorBox = document.getElementById("loginError");
  errorBox.textContent = "Logging in...";

  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value.trim(),
        password: document.getElementById("loginPassword").value
      })
    });

    const data = await res.json();

    if (!res.ok) {
      errorBox.textContent = data.error || "Login failed.";
      return;
    }

    currentUser = data.user;

document.getElementById("loginForm").reset();
errorBox.textContent = "";

if (currentUser.role === "admin") {
  showAdminApp();
} else {
  showStudentApp();
  await syncPublicState();
}

  } catch (error) {
    errorBox.textContent = "Cannot connect to TokenBite server.";
  }
});



async function syncPublicState() {
  if (!backendOnline || !currentUser) return;

  try {
    const res = await fetch(`${API_BASE}/api/state`, {
      credentials: "same-origin"
    });

    if (res.status === 401) {
      currentUser = null;
      showAuthView();
      return;
    }

    if (!res.ok) {
      throw new Error("Sync failed");
    }

    const data = await res.json();

    state.date = data.date;
    state.counters = data.counters;
    state.sold = data.sold;
    state.paused = data.paused;
    state.offlineMode = data.offlineMode;
    state.expoMode = data.expoMode;
    serverRemaining = data.remaining;
    renderStudent();

  } catch (error) {
    console.error("Student state sync failed:", error);
    alert("Unable to load the menu from the server.");
  }
}

async function syncKitchenState() {
  if (!backendOnline || !kitchenUnlocked || currentUser?.role !== "admin") {
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/kitchen/state`, {
      credentials: "same-origin"
    });

    if (res.status === 401 || res.status === 403) {
      currentUser = null;
      kitchenUnlocked = false;
      showAuthView();
      return;
    }

    if (!res.ok) {
      throw new Error("Kitchen sync failed");
    }

    const data = await res.json();

    state = {
      date: data.date,
      counters: data.counters,
      sold: data.sold,
      paused: data.paused,
      orders: data.orders,
      offlineMode: data.offlineMode,
      expoMode: data.expoMode
    };

    renderKitchen();
  } catch (error) {
    console.error("Kitchen sync failed:", error);
  }
}

function getRemaining(item, wave = currentWave) {
  if (state.paused[item.id]) return 0;
  if (backendOnline && serverRemaining) {
    if (item.session === "lunch") {
      const val = serverRemaining[`${item.id}_${wave}`];
      return typeof val === "number" ? val : 0;
    }
    const val = serverRemaining[item.id];
    return val === null ? Infinity : typeof val === "number" ? val : 0;
  }
  if (item.limit === null && item.limitW1 === undefined) return Infinity;
  if (item.session === "lunch") {
    const cap = wave === "W1" ? item.limitW1 : item.limitW2;
    const used = state.sold[`${item.id}_${wave}`] || 0;
    return Math.max(0, cap - used);
  }
  return Math.max(0, item.limit - (state.sold[item.id] || 0));
}

function isSessionOpen(session) {
  if (state.offlineMode && session !== "express") {
    return {
      open: false,
      text: "Paused temporarily — canteen is in Offline Mode."
    };
  }

  if (state.expoMode && session !== "express") {
  return {
    open: true,
    text: "Expo Demo Mode is ON · Booking is available for demonstration."
  };
}

  const now = getCurrentTimeMinutes();

  if (session === "tiffin") {
    if (now >= 420 && now < 510) {
      return {
        open: true,
        text: "Tiffin Open (7:00–8:30 AM) · Pickup 8:30–9:30 AM"
      };
    }

    return {
      open: false,
      text: "Tiffin booking is open strictly from 7:00 AM to 8:30 AM IST."
    };
  }

  if (session === "lunch") {
    if (now >= 420 && now < 600) {
      const waveNote = currentWave === "W1"
        ? "Wave 1 (2nd–4th yr) · Pickup 12:30–1:00 PM"
        : "Wave 2 (1st yr) · Pickup 1:00–1:30 PM";

      return {
        open: true,
        text: `Lunch Open (7:00–10:00 AM) · ${waveNote}`
      };
    }

    return {
      open: false,
      text: "Lunch booking closes strictly at 10:00 AM IST (opens 7:00 AM)."
    };
  }

  if (session === "snacks") {
    if (now >= 870 && now < 960) {
      return {
        open: true,
        text: "Evening Snacks Live (2:30–4:00 PM) · Instant order & eat!"
      };
    }

    return {
      open: false,
      text: "Evening Snacks opens live at 2:30 PM – 4:00 PM IST."
    };
  }

  return {
    open: true,
    text: "Express Counter 2 Open All Day · Ice Cream pulled fresh on scan."
  };
}

function getCartKey(itemId) {
  if (itemId === "ice_cream") return `ice_cream__${selectedIceCream}`;
  return itemId;
}

function getCartItemsArray() {
  return Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([key, qty]) => {
      const [id, variant] = key.split("__");
      const item = MENU_ITEMS.find(m => m.id === id);
      return { key, item, variant: variant || null, qty };
    });
}

function renderStudent() {
  const mins = getCurrentTimeMinutes();
  document.getElementById("clockDisplay").textContent = formatClockLabel(mins);

  document.querySelectorAll(".session-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.session === currentSession);
  });

  document.getElementById("lunchControls").style.display = currentSession === "lunch" ? "flex" : "none";

  const status = isSessionOpen(currentSession);
  const banner = document.getElementById("sessionBanner");
  banner.textContent = status.text;
  banner.classList.toggle("closed", !status.open);

  const grid = document.getElementById("menuGrid");
  grid.innerHTML = "";

  const items = MENU_ITEMS.filter(item => {
    if (item.session !== currentSession) return false;
    if (currentSession === "lunch" && vegOnly && !item.veg) return false;
    return true;
  });

  items.forEach(item => {
    const rem = getRemaining(item);
    const isSoldOut = rem === 0 || state.paused[item.id];
    const isLow = Number.isFinite(rem) && rem > 0 && rem <= 10;
    const key = getCartKey(item.id);
    const qty = cart[key] || 0;

    const card = document.createElement("div");
    card.className = "item-card";

    let badges = `<span class="badge ${item.veg ? "veg" : "nonveg"}">${item.veg ? "VEG" : "NON-VEG"}</span>`;
    if (isSoldOut) badges += ` <span class="badge sold">SOLD OUT</span>`;
    else if (isLow) badges += ` <span class="badge low">${rem} left</span>`;
    else if (Number.isFinite(rem)) badges += ` <span class="badge info">${rem} left</span>`;
    if (item.note) badges += ` <span class="badge info">${item.note}</span>`;

    let variantsHtml = "";
    if (item.variants) {
      variantsHtml =
        `<div class="variant-row">` +
        item.variants
          .map(v => `<button class="variant-chip ${selectedIceCream === v ? "active" : ""}" data-var="${v}">${v}</button>`)
          .join("") +
        `</div>`;
    }

    const activeImg = item.variantImgs
      ? item.variantImgs[selectedIceCream] || item.img
      : item.img;

    card.innerHTML = `
      <div class="item-img-wrap">
        <img class="item-img" src="${IMG_BASE}/${activeImg}.jpg" alt="${item.name}" loading="lazy" />
        <div class="item-img-fallback">
          ${item.name}
          <span>${item.serving}</span>
        </div>
      </div>
      <div class="item-body">
        <div>
          <div class="item-top">
            <h3>${item.name}</h3>
            <span class="price">₹${item.price}</span>
          </div>
          <div class="serving">${item.serving}</div>
          <div>${badges}</div>
          ${variantsHtml}
        </div>
        <div class="qty-row">
          <small class="muted">${qty > 0 ? `${qty * item.unitCount} ${item.unit} · ₹${qty * item.price}` : `Max ${MAX_QTY_PER_ITEM}/order`}</small>
          <div class="qty-box">
            <button class="qty-btn" data-act="dec" data-id="${item.id}" ${qty === 0 ? "disabled" : ""}>-</button>
            <strong>${qty}</strong>
            <button class="qty-btn" data-act="inc" data-id="${item.id}" ${!status.open || isSoldOut || qty >= MAX_QTY_PER_ITEM || qty >= rem ? "disabled" : ""}>+</button>
          </div>
        </div>
      </div>
    `;

    const imgEl = card.querySelector(".item-img");
    const fallbackEl = card.querySelector(".item-img-fallback");
    const exts = ["jpg", "jpeg", "png", "webp", "avif", "jfif"];
    let extIndex = 0;
    imgEl.addEventListener("error", () => {
      extIndex += 1;
      if (extIndex < exts.length) {
        imgEl.src = `${IMG_BASE}/${activeImg}.${exts[extIndex]}`;
      } else {
        imgEl.style.display = "none";
        fallbackEl.style.display = "flex";
      }
    });

    card.querySelectorAll(".variant-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        selectedIceCream = chip.dataset.var;
        renderStudent();
      });
    });

    card.querySelectorAll(".qty-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const k = getCartKey(btn.dataset.id);
        const cur = cart[k] || 0;
        if (btn.dataset.act === "inc") {
          const itemObj = MENU_ITEMS.find(m => m.id === btn.dataset.id);
          if (cur < MAX_QTY_PER_ITEM && cur < getRemaining(itemObj)) cart[k] = cur + 1;
        } else {
          if (cur > 0) cart[k] = cur - 1;
          if (cart[k] === 0) delete cart[k];
        }
        renderStudent();
        updateCartBar();
      });
    });

    grid.appendChild(card);
  });

  updateCartBar();
}

function updateCartBar() {
  const arr = getCartItemsArray();
  const bar = document.getElementById("cartBar");
  if (arr.length === 0) {
    bar.style.display = "none";
    return;
  }
  const totalQty = arr.reduce((s, e) => s + e.qty, 0);
  const totalAmt = arr.reduce((s, e) => s + e.qty * e.item.price, 0);
  document.getElementById("cartCount").textContent = `${totalQty} item${totalQty > 1 ? "s" : ""}`;
  document.getElementById("cartTotal").textContent = `₹${totalAmt}`;
  bar.style.display = "flex";
}

function getTokenPrefix(session, wave) {
  if (session === "tiffin") return "T";
  if (session === "lunch") return wave === "W1" ? "A" : "B";
  if (session === "snacks") return "E";
  return "X";
}

function openCheckoutModal() {
  const arr = getCartItemsArray();
  if (arr.length === 0) return;
  document.getElementById("stepDetails").style.display = "block";
  document.getElementById("stepSummary").style.display = "none";
  document.getElementById("stepUpi").style.display = "none";
  document.getElementById("stepSuccess").style.display = "none";
  document.getElementById("modalTitle").textContent = "Student Details";

  const totalAmt = arr.reduce((s, e) => s + e.qty * e.item.price, 0);
  document.getElementById("formSummaryPreview").innerHTML =
    arr.map(e => `${e.qty}× ${e.item.name}${e.variant ? ` (${e.variant})` : ""} — ₹${e.qty * e.item.price}`).join("<br>") +
    `<br><strong>Total: ₹${totalAmt}</strong>`;

  document.getElementById("checkoutModal").style.display = "grid";
}

function showPrePaymentSummary() {
  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const maskedPhone = `${phone.slice(0, 2)}XXXXXX${phone.slice(8)}`;
  const arr = getCartItemsArray();
  const totalAmt = arr.reduce((s, e) => s + e.qty * e.item.price, 0);
  const nonExpress = arr.find(e => e.item.session !== "express");
  const firstSession = nonExpress ? nonExpress.item.session : "express";
  const prefix = getTokenPrefix(firstSession, currentWave);

  let pickupText = "Express Counter 2";
  if (firstSession === "tiffin") pickupText = "8:30–9:30 AM · Counter 1";
  else if (firstSession === "lunch") pickupText = currentWave === "W1" ? "Wave 1 · 12:30–1:00 PM · Counter 1" : "Wave 2 · 1:00–1:30 PM · Counter 1";
  else if (firstSession === "snacks") pickupText = "Live 2:30–4:00 PM · Instant";

  document.getElementById("prePaySummary").innerHTML = `
    <div><strong>Student:</strong> ${name} · ${maskedPhone}</div>
    <div><strong>Slot:</strong> ${prefix}- · ${pickupText}</div>
    <hr style="border:none;border-top:1px solid #dfe4ec;margin:8px 0;">
    ${arr.map(e => `<div>${e.qty}× ${e.item.name}${e.variant ? ` (${e.variant})` : ""} (${e.qty * e.item.unitCount} ${e.item.unit}) — ₹${e.qty * e.item.price}</div>`).join("")}
    <hr style="border:none;border-top:1px solid #dfe4ec;margin:8px 0;">
    <div><strong>Total Payable: ₹${totalAmt}</strong></div>
  `;

  const hasChoco = Boolean(cart["choco_roll"]);
  document.getElementById("btnAddChocoRoll").style.display = hasChoco ? "none" : "block";

  document.getElementById("modalTitle").textContent = "Pre-Payment Summary";
  document.getElementById("stepDetails").style.display = "none";
  document.getElementById("stepSummary").style.display = "block";
}

function showTokenReceipt(order, modeLabel) {
  document.getElementById("tokenReceipt").innerHTML = `
    <span class="token-pill t-${order.prefix}">${order.prefix === "A" ? "WAVE 1" : order.prefix === "B" ? "WAVE 2" : order.session.toUpperCase()}</span>
    <div class="token-big">${order.token}</div>
    <p><strong>${order.name} · ••••${order.last4}</strong></p>
    <p class="muted">${order.items.join(", ")}</p>
    <p><strong>Paid: ₹${order.total} (${modeLabel})</strong></p>
    ${order.paymentId ? `<p class="small-note">Ref: ${order.paymentId}</p>` : ""}
    <small class="muted">Show this token at the counter. One-time pickup.</small>
  `;

  cart = {};
  document.getElementById("modalTitle").textContent = "Token Issued!";
  document.getElementById("stepSummary").style.display = "none";
  document.getElementById("stepUpi").style.display = "none";
  document.getElementById("stepSuccess").style.display = "block";
  renderStudent();
}

function finalizeOfflineOrder() {
  const arr = getCartItemsArray();
  const nonExpress = arr.find(e => e.item.session !== "express");
  const firstSession = nonExpress ? nonExpress.item.session : "express";
  const prefix = getTokenPrefix(firstSession, currentWave);
  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const totalAmt = arr.reduce((s, e) => s + e.qty * e.item.price, 0);

  state.counters[prefix] += 1;

  const tokenNum = String(state.counters[prefix]).padStart(3, "0");
  const token = `${prefix}-${tokenNum}`;

  arr.forEach(e => {
    if (e.item.session === "lunch") {
      const key = `${e.item.id}_${currentWave}`;
      state.sold[key] = (state.sold[key] || 0) + e.qty;
    } else {
      state.sold[e.item.id] = (state.sold[e.item.id] || 0) + e.qty;
    }
  });

  const order = {
    token,
    prefix,
    name,
    phone,
    last4: phone.slice(-4),
    session: firstSession,
    wave: firstSession === "lunch" ? currentWave : null,
    items: arr.map(e => `${e.qty}× ${e.item.name}${e.variant ? ` (${e.variant})` : ""}`),
    total: totalAmt,
    paymentId: `DEMO-QR-${Date.now().toString().slice(-6)}`,
    collected: false,
    time: formatClockLabel(getCurrentTimeMinutes())
  };

  state.orders.unshift(order);
  saveLocalState();
  showTokenReceipt(order, "Demo UPI QR");
  if (kitchenUnlocked) renderKitchen();
}

async function completeDemoQrPayment() {
  if (!backendOnline || !currentUser || currentUser.role !== "student") {
  alert("Please log in with a user account and connect to the TokenBite server before placing an order.");
  return;
}

  const btn = document.getElementById("btnSimSuccess");

// Prevent duplicate checkout requests.
if (btn.disabled) return;

const arr = getCartItemsArray();

// Stop if the previous order already cleared the cart.
if (arr.length === 0) return;

const name = document.getElementById("custName").value.trim();const phone = document.getElementById("custPhone").value.trim();

  btn.disabled = true;
  btn.textContent = "Generating Token...";

  try {
    const res = await fetch(`${API_BASE}/api/orders/demo-checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        wave: currentWave,
        items: arr.map(e => ({ id: e.item.id, qty: e.qty, variant: e.variant })),
        demoTime: document.getElementById("demoClockSelect")?.value || "real"      })
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      alert(data.error || "Could not complete order.");
      await syncPublicState();
      return;
    }

    showTokenReceipt(data.order, "Demo UPI QR");
    await syncPublicState();
    if (kitchenUnlocked) await syncKitchenState();
  } catch (_) {
    alert("Cannot reach TokenBite server. Check that npm start is running.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Simulate UPI Paid ✓";
  }
}

function renderKitchen() {
  document.getElementById("kitchenDateLabel").textContent = `IST Date: ${state.date} · Auto-resets at 12:00 AM IST`;
  document.getElementById("offlineModeToggle").checked = state.offlineMode;
  document.getElementById("expoModeToggle").checked = state.expoMode;
  const collectedCount = state.orders.filter(o => o.collected).length;
  const totalSales = state.orders.reduce((s, o) => s + o.total, 0);

document.getElementById("kitchenStats").innerHTML = `
  <div class="stat-card"><small>Total Orders</small><strong>${state.orders.length}</strong></div>
  <div class="stat-card"><small>Collected</small><strong>${collectedCount}</strong></div>
  <div class="stat-card"><small>Demo Revenue</small><strong>₹${totalSales}</strong></div>
`;

  const ordersList = document.getElementById("ordersList");
  if (state.orders.length === 0) {
    ordersList.innerHTML = `<p class="muted">No orders yet today.</p>`;
  } else {
    ordersList.innerHTML = "";
    state.orders.forEach((o, idx) => {
      const div = document.createElement("div");
      div.className = `order-item ${o.collected ? "collected" : ""}`;
      div.innerHTML = `
        <div>
          <span class="token-pill t-${o.prefix}">${o.token}</span>
          <strong> ${o.name} · ${o.last4}</strong>
          <div class="muted">${o.items.join(", ")} · ₹${o.total} · ${o.time}</div>
        </div>
        <button class="${o.collected ? "secondary-btn" : "primary-btn"}" ${o.collected ? "disabled" : ""}>
          ${o.collected ? "Collected ✓" : "Mark Collected"}
        </button>
      `;
      const btn = div.querySelector("button");
      if (!o.collected) {
        btn.addEventListener("click", async () => {
          if (backendOnline) {
            await fetch(`${API_BASE}/api/kitchen/collect/${encodeURIComponent(o.token)}`, {
              method: "POST",
              credentials: "same-origin"
            });
            await syncKitchenState();
          } else {
            state.orders[idx].collected = true;
            saveLocalState();
            renderKitchen();
          }
        });
      }
      ordersList.appendChild(div);
    });
  }

  const stockList = document.getElementById("stockControlList");
  stockList.innerHTML = "";
  MENU_ITEMS.forEach(item => {
    const isLunch = item.session === "lunch";
    const statusText = isLunch
      ? `W1: ${getRemaining(item, "W1")} | W2: ${getRemaining(item, "W2")}`
      : Number.isFinite(getRemaining(item)) ? `${getRemaining(item)} left` : "No limit";

    const row = document.createElement("div");
    row.className = "stock-item";
    row.innerHTML = `
      <div>
        <strong>${item.name}</strong>
        <div class="muted">${statusText} · ₹${item.price}</div>
      </div>
      <div style="display:flex;gap:6px;">
        <button class="secondary-btn" data-walkin="${item.id}">+1 Walk-in</button>
        <button class="${state.paused[item.id] ? "primary-btn" : "danger-btn"}" data-pause="${item.id}">
          ${state.paused[item.id] ? "Enable" : "Pause"}
        </button>
      </div>
    `;

    row.querySelector("[data-walkin]").addEventListener("click", async () => {
      if (backendOnline) {
        await fetch(`${API_BASE}/api/kitchen/walkin`, {
          method: "POST",
          headers: { "Content-Type": "application/json"}, 
          credentials: "same-origin",
          body: JSON.stringify({ itemId: item.id, wave: currentWave })
        });
        await syncPublicState();
        await syncKitchenState();
      } else {
        if (isLunch) {
          const key = `${item.id}_${currentWave}`;
          state.sold[key] = (state.sold[key] || 0) + 1;
        } else {
          state.sold[item.id] = (state.sold[item.id] || 0) + 1;
        }
        saveLocalState();
        renderKitchen();
        renderStudent();
      }
    });

    row.querySelector("[data-pause]").addEventListener("click", async () => {
      if (backendOnline) {
        await fetch(`${API_BASE}/api/kitchen/pause`, {
          method: "POST",
          headers: { "Content-Type": "application/json"},
          credentials: "same-origin",
          body: JSON.stringify({ itemId: item.id })
        });
        await syncPublicState();
        await syncKitchenState();
      } else {
        state.paused[item.id] = !state.paused[item.id];
        saveLocalState();
        renderKitchen();
        renderStudent();
      }
    });

    stockList.appendChild(row);
  });
}

document.querySelectorAll(".session-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    currentSession = btn.dataset.session;
    cart = {};
    renderStudent();
  });
});

document.querySelectorAll(".wave-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    currentWave = btn.dataset.wave;
    document.querySelectorAll(".wave-btn").forEach(b => b.classList.toggle("active", b === btn));
    cart = {};
    renderStudent();
  });
});

document.getElementById("vegOnlyToggle").addEventListener("change", e => {
  vegOnly = e.target.checked;
  renderStudent();
});
const demoClock = document.getElementById("demoClockSelect");

if (demoClock) {
  demoClock.addEventListener("change", renderStudent);
}
document.getElementById("offlineModeToggle").addEventListener("change", async e => {
  const enabled = e.target.checked;
  if (backendOnline) {
    await fetch(`${API_BASE}/api/kitchen/offline`, {
      method: "POST",
      headers: { "Content-Type": "application/json"},
      credentials: "same-origin" ,
      body: JSON.stringify({ offlineMode: enabled })
    });
    await syncPublicState();
    await syncKitchenState();
  } else {
    state.offlineMode = enabled;
    saveLocalState();
    renderStudent();
  }
});

document.getElementById("expoModeToggle").addEventListener("change", async e => {
  const enabled = e.target.checked;

  if (!backendOnline) {
    alert("Expo Demo Mode requires the backend server.");
    e.target.checked = false;
    return;
  }

  try {
    const response = await fetch(`${API_BASE}/api/kitchen/expo`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ expoMode: enabled })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Could not update Expo Mode.");
    }

    await syncPublicState();
    await syncKitchenState();

    alert(result.message);
  } catch (error) {
    e.target.checked = !enabled;
    alert(error.message || "Failed to update Expo Mode.");
  }
});

document.getElementById("btnResetDemo").addEventListener("click", async () => {
  if (!confirm("Reset all today's orders, tokens, and stock caps?")) return;
  if (backendOnline) {
    await fetch(`${API_BASE}/api/kitchen/reset`, {
      method: "POST",
      credentials: "same-origin"
    });
    await syncPublicState();
    await syncKitchenState();
  } else {
    state = createFreshDayState(getTodayIST());
    saveLocalState();
    renderKitchen();
    renderStudent();
  }
});

document.getElementById("btnOpenCheckout").addEventListener("click", openCheckoutModal);
document.getElementById("btnCloseCheckout").addEventListener("click", () => {
  document.getElementById("checkoutModal").style.display = "none";
});

document.getElementById("bookingForm").addEventListener("submit", e => {
  e.preventDefault();
  showPrePaymentSummary();
});

document.getElementById("btnBackToDetails").addEventListener("click", () => {
  document.getElementById("stepSummary").style.display = "none";
  document.getElementById("stepDetails").style.display = "block";
});

document.getElementById("btnAddChocoRoll").addEventListener("click", () => {
  cart["choco_roll"] = 1;
  showPrePaymentSummary();
  updateCartBar();
});

document.getElementById("btnProceedToUpi").addEventListener("click", () => {
  const arr = getCartItemsArray();

  const totalAmt = arr.reduce(
    (sum, e) => sum + e.qty * e.item.price,
    0
  );

  if (arr.length === 0 || totalAmt <= 0) {
    alert("Your cart is empty. Please add an item again.");
    return;
  }

  document.getElementById("upiAmountText").textContent = `₹${totalAmt}`;
  document.getElementById("modalTitle").textContent = "Scan Demo UPI QR";
  document.getElementById("stepSummary").style.display = "none";
  document.getElementById("stepUpi").style.display = "block";
});

document.getElementById("btnSimFail").addEventListener("click", () => {
  alert("Payment failed or cancelled. No token was issued and stock was not deducted.");
  document.getElementById("checkoutModal").style.display = "none";
});

document.getElementById("btnSimSuccess").addEventListener("click", completeDemoQrPayment);
document.getElementById("btnDoneOrder").addEventListener("click", () => {
  document.getElementById("checkoutModal").style.display = "none";
});

function wireQrFallback() {
  const qrImg = document.getElementById("qrcodeImg");
  if (!qrImg) return;
  const fallbacks = [
    `${IMG_BASE}/qrcode.jpg`,
    "../assets/qrcode.jpg",
    "/assets/qrcode.jpg"
  ];
  let idx = 0;
  qrImg.addEventListener("error", () => {
    if (idx < fallbacks.length) {
      qrImg.src = fallbacks[idx++];
    }
  });
}

async function initApp() {
  wireQrFallback();

  showAuthView();

  await checkBackendHealth();

  if (backendOnline) {
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, {
        credentials: "same-origin"
      });

      if (res.ok) {
        const data = await res.json();

        if (data.authenticated) {
  currentUser = data.user;

  if (currentUser.role === "admin") {
    showAdminApp();
  } else {
    showStudentApp();
    await syncPublicState();
  }
}
      }
    } catch (error) {
      console.error("Session verification failed:", error);
    }
  }

  authChecking = false;

  setInterval(async () => {
    if (!backendOnline) return;

    if (currentUser) {
      await syncPublicState();
    }

    const kitchenVisible =
      document.getElementById("kitchenView").style.display !== "none";

    if (kitchenUnlocked && kitchenVisible) {
      await syncKitchenState();
    }
  }, 4000);

  setInterval(() => {
  const demoClock = document.getElementById("demoClockSelect");

  if (currentUser && (!demoClock || demoClock.value === "real")) {
    renderStudent();
  }
}, 30000);
}
initApp();
