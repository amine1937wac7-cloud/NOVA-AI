require("dotenv").config();
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "users.json");

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_FILE)) fs.writeFileSync(DB_FILE, JSON.stringify({ users: [] }, null, 2));

function readDB() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); }
  catch { return { users: [] }; }
}
function writeDB(db) {
  const temp = DB_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(db, null, 2));
  fs.renameSync(temp, DB_FILE);
}
function publicUser(user) {
  return { id: user.id, email: user.email, credits: user.credits, plan: user.plan, history: user.history };
}
function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: "Please sign in first." });
  const db = readDB();
  const user = db.users.find(u => u.id === req.session.userId);
  if (!user) { req.session.destroy(() => {}); return res.status(401).json({ error: "Session expired." }); }
  req.user = user;
  req.db = db;
  next();
}

app.use(express.json({ limit: "1mb" }));
app.use(session({
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 24 * 60 * 60 * 1000 }
}));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/config", (req, res) => {
  res.json({ demoMode: !process.env.OPENAI_API_KEY, premiumEnabled: false, adsEnabled: false });
});

app.post("/api/signup", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (password.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters." });
  const db = readDB();
  if (db.users.some(u => u.email === email)) return res.status(409).json({ error: "An account with this email already exists." });
  const user = {
    id: require("crypto").randomUUID(),
    email,
    passwordHash: await bcrypt.hash(password, 12),
    credits: 5,
    plan: "free",
    history: [],
    createdAt: new Date().toISOString()
  };
  db.users.push(user); writeDB(db);
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

app.post("/api/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const db = readDB();
  const user = db.users.find(u => u.email === email);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Email or password is incorrect." });
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get("/api/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

app.post("/api/generate", requireAuth, async (req, res) => {
  const prompt = String(req.body.prompt || "").trim();
  if (prompt.length < 3 || prompt.length > 1000) return res.status(400).json({ error: "Prompt must be between 3 and 1000 characters." });
  if (req.user.credits < 1) return res.status(402).json({ error: "You are out of credits." });

  // Demo mode: return a locally generated preview. No AI provider is contacted.
  if (!process.env.OPENAI_API_KEY) {
    req.user.credits -= 1;
    const item = { id: require("crypto").randomUUID(), prompt, imageUrl: null, demo: true, createdAt: new Date().toISOString() };
    req.user.history.unshift(item);
    req.user.history = req.user.history.slice(0, 30);
    writeDB(req.db);
    return res.json({ item, user: publicUser(req.user), demoMode: true });
  }

  try {
    const response = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1", prompt, size: "1024x1024" })
    });
    const payload = await response.json();
    if (!response.ok) {
      const message = payload?.error?.message || "Image provider request failed.";
      return res.status(502).json({ error: message });
    }
    const imageUrl = payload?.data?.[0]?.url || (payload?.data?.[0]?.b64_json ? `data:image/png;base64,${payload.data[0].b64_json}` : null);
    if (!imageUrl) return res.status(502).json({ error: "The image provider returned no image." });
    req.user.credits -= 1;
    const item = { id: require("crypto").randomUUID(), prompt, imageUrl, demo: false, createdAt: new Date().toISOString() };
    req.user.history.unshift(item);
    req.user.history = req.user.history.slice(0, 30);
    writeDB(req.db);
    res.json({ item, user: publicUser(req.user), demoMode: false });
  } catch (err) {
    res.status(502).json({ error: "Could not reach the image provider. Please try again." });
  }
});

// Credits are deliberately not granted by a fake ad callback.
// Connect a real rewarded-ad provider and verify its server-side reward callback before enabling this.
app.post("/api/reward", requireAuth, (req, res) => {
  res.status(501).json({ error: "Rewarded ads are not configured yet. No credits were added." });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

app.listen(PORT, () => console.log(`NOVA AI running at http://localhost:${PORT}`));
