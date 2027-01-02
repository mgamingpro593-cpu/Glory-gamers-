// api/server.js : tout le serveur du site (games, image, notifications, status, me, users, support, chat, download, track, gamestats, reviews)
const lib = (() => {
const module = { exports: {} };
const crypto = require("crypto");
const CLIENT_ID = "260988431647-adjv3rtfn9jli63qdvo44gjbb41afudm.apps.googleusercontent.com";
const ADMINS = ["glorylvz985@gmail.com", "sanzaeddy04@gmail.com"].concat(String(process.env.ADMIN_EMAIL || "").split(",")).map(s => s.trim().toLowerCase()).filter(Boolean);
const isAdminEmail = e => ADMINS.includes(String(e || "").toLowerCase());
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const hasDb = Boolean(REDIS_URL && REDIS_TOKEN);
async function redis(command) {
  const response = await fetch(REDIS_URL, {
    method: "POST",
    headers: { Authorization: "Bearer " + REDIS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(command)
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}
async function getJson(key, fallback) {
  const raw = await redis(["GET", key]);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}
function setJson(key, value) {
  return redis(["SET", key, JSON.stringify(value)]);
}
async function inspectAdmin(idToken) {
  if (!idToken) return { ok: false, reason: "pas de jeton : déconnecte-toi puis reconnecte-toi avec Google." };
  let t;
  try {
    const response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken));
    if (!response.ok) return { ok: false, reason: "Google a refusé le jeton (session expirée). Déconnecte-toi puis reconnecte-toi." };
    t = await response.json();
  } catch (e) {
    return { ok: false, reason: "le serveur n'arrive pas à joindre Google." };
  }
  if (t.aud !== CLIENT_ID) return { ok: false, reason: "le jeton ne vient pas du bon ID client Google." };
  if (String(t.email_verified) !== "true") return { ok: false, reason: "l'adresse e-mail du compte n'est pas vérifiée par Google." };
  if (Number(t.exp) * 1000 <= Date.now()) return { ok: false, reason: "session expirée. Déconnecte-toi puis reconnecte-toi." };
  if (!isAdminEmail(t.email)) return { ok: false, reason: "le compte " + (t.email || "?") + " n'est pas autorisé." };
  return { ok: true, reason: "" };
}
async function verifyAdmin(idToken) {
  return (await inspectAdmin(idToken)).ok;
}
const text = (v, max) => String(v == null ? "" : v).trim().slice(0, max);
function cleanUrl(v) {
  try {
    const u = new URL(String(v).trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch (e) {
    return "";
  }
}
const MEDIA_RE = /^\/api\/image\?id=([a-f0-9]{32})$/;
function cleanMedia(v) {
  const s = String(v == null ? "" : v).trim();
  return MEDIA_RE.test(s) ? s : cleanUrl(s);
}
function mediaId(url) {
  const m = MEDIA_RE.exec(String(url || ""));
  return m ? m[1] : null;
}
const LINK_RE = /^[a-z0-9._-]+\.html(?:[?#][A-Za-z0-9=&%._#-]*)?$/i;
function cleanLink(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s) return "";
  return LINK_RE.test(s) ? s : cleanUrl(s);
}
function num(v, max) {
  const n = parseFloat(String(v == null ? "" : v).replace(",", "."));
  if (!isFinite(n) || n <= 0 || n > max) return null;
  return Math.round(n * 10) / 10;
}
function readBody(req) {
  if (typeof req.body === "string") return req.body ? JSON.parse(req.body) : {};
  return req.body || {};
}
function slug(name) {
  return (
    name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "jeu"
  );
}
const NOTIF_KEY = "glory_notifs";
async function pushNotification(n) {
  const list = await getJson(NOTIF_KEY, []);
  const item = {
    id: Date.now().toString(36) + crypto.randomBytes(3).toString("hex"),
    title: text(n.title, 80),
    body: text(n.body, 240),
    url: cleanLink(n.url),
    createdAt: Date.now()
  };
  list.unshift(item);
  await setJson(NOTIF_KEY, list.slice(0, 50));
  try { await sendPush(); } catch (e) {} // notification sur les téléphones, même app fermée
  return item;
}

// ----- Web Push (notifications même quand l'application est fermée) -----
const PUSH_KEY = "glory_push";   // hash : empreinte du endpoint -> abonnement JSON
const VAPID_KEY = "glory_vapid"; // clés VAPID, générées automatiquement une seule fois
async function vapid() {
  let raw = await redis(["GET", VAPID_KEY]);
  let jwk;
  if (raw) { try { jwk = JSON.parse(raw); } catch (e) {} }
  if (!jwk) {
    const kp = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    jwk = kp.privateKey.export({ format: "jwk" });
    await redis(["SET", VAPID_KEY, JSON.stringify(jwk), "NX"]);
    raw = await redis(["GET", VAPID_KEY]);
    try { jwk = JSON.parse(raw); } catch (e) {}
  }
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]).toString("base64url");
  return { jwk, pub, key: crypto.createPrivateKey({ key: jwk, format: "jwk" }) };
}
function vapidHeader(v, endpoint) {
  const aud = new URL(endpoint).origin;
  const head = Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })).toString("base64url");
  const body = Buffer.from(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:" + ADMINS[0] })).toString("base64url");
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body), { key: v.key, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return "vapid t=" + head + "." + body + "." + sig + ", k=" + v.pub;
}
const subId = endpoint => crypto.createHash("sha256").update(endpoint).digest("hex").slice(0, 24);
async function sendPush() {
  const all = await redis(["HGETALL", PUSH_KEY]);
  if (!all || !all.length) return;
  const v = await vapid();
  const jobs = [];
  for (let i = 0; i < all.length && jobs.length < 1500; i += 2) {
    const id = all[i];
    let sub; try { sub = JSON.parse(all[i + 1]); } catch (e) { continue; }
    if (!sub || !sub.endpoint) continue;
    jobs.push((async () => {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 6000);
      try {
        const r = await fetch(sub.endpoint, { method: "POST", signal: ctl.signal, headers: { Authorization: vapidHeader(v, sub.endpoint), TTL: "86400", Urgency: "high", "Content-Length": "0" } });
        if (r.status === 404 || r.status === 410) await redis(["HDEL", PUSH_KEY, id]);
      } catch (e) {} finally { clearTimeout(timer); }
    })());
  }
  await Promise.all(jobs);
}
module.exports = {
  CLIENT_ID, hasDb, redis, getJson, setJson, verifyAdmin, inspectAdmin, text, cleanUrl, cleanMedia, mediaId,
  cleanLink, num, readBody, slug, pushNotification, NOTIF_KEY, vapid, subId, PUSH_KEY, isAdminEmail
};
return module.exports;
})();
const handleGames = (() => {
const module = { exports: {} };
const { hasDb, getJson, setJson, redis, verifyAdmin, text, cleanMedia, cleanUrl, mediaId, num, readBody, slug, pushNotification } = lib;
const KEY = "glory_games";
const CATEGORIES = ["Action", "Sport", "Course", "Aventure"];
const cleanMediaList = (v, max) => (Array.isArray(v) ? v : []).map(cleanMedia).filter(Boolean).slice(0, max);
const cleanLinks = (v, max) => (Array.isArray(v) ? v : []).map(cleanUrl).filter(Boolean).slice(0, max);
function cleanGame(g) {
  const name = text(g.name, 80);
  if (!name) throw new Error("Le nom du jeu est obligatoire.");
  const category = CATEGORIES.includes(g.category) ? g.category : "Action";
  const logo = cleanMedia(g.logo);
  const screenshots = cleanMediaList(g.screenshots, 10);
  return {
    id: slug(name) + "-" + Date.now().toString(36),
    name,
    category,
    genre: category,
    platform: text(g.platform, 30) || "Android",
    size: text(g.size, 30) || "-",
    version: text(g.version, 30) || "1.0",
    developer: text(g.developer, 80),
    description: text(g.description, 3000),
    info: text(g.info, 2000),
    logo,
    cover: cleanMedia(g.cover) || logo || screenshots[0] || "",
    screenshots,
    downloadUrls: cleanLinks(g.downloadUrls, 5),
    apkUrl: cleanUrl(g.apkUrl),
    obbUrl: cleanUrl(g.obbUrl),
    dataUrl: cleanUrl(g.dataUrl),
    minAndroid: num(g.minAndroid, 20),
    minRam: num(g.minRam, 64),
    recRam: num(g.recRam, 64),
    minStorage: num(g.minStorage, 200),
    premium: g.premium === true || g.premium === "true" || g.premium === "on",
    createdAt: Date.now()
  };
}
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!hasDb) {
    if (req.method === "GET") return res.status(200).json([]);
    return res.status(500).json({ error: "Base de données non configurée (Upstash Redis dans Vercel > Storage)." });
  }
  try {
    if (req.method === "GET") {
      const list = await getJson(KEY, []);
      // les liens des jeux réservés aux abonnés ne sont jamais envoyés au public
      return res.status(200).json(list.map(g => (g.premium
        ? Object.assign({}, g, { downloadUrls: [], apkUrl: "", obbUrl: "", dataUrl: "" })
        : g)));
    }
    if (req.method === "POST") {
      const body = readBody(req);
      if (!(await verifyAdmin(body.idToken))) {
        return res.status(401).json({ error: "Accès refusé : reconnecte-toi avec le compte admin." });
      }
      const games = await getJson(KEY, []);
      if (body.action === "add") {
        const game = cleanGame(body.game || {});
        games.push(game);
        await setJson(KEY, games);
        if (body.notify !== false) {
          try {
            await pushNotification({
              title: "Nouveau jeu : " + game.name,
              body: game.category + (game.developer ? " • " + game.developer : ""),
              url: "game.html?id=" + game.id
            });
          } catch (e) {
          }
        }
        return res.status(200).json(game);
      }
      if (body.action === "delete") {
        const target = games.find(g => g.id === body.id);
        await setJson(KEY, games.filter(g => g.id !== body.id));
        try {
          await Promise.all([
            redis(["DEL", "glory_rev:" + body.id, "glory_dlby:" + body.id]),
            redis(["HDEL", "glory_dl", body.id]),
            redis(["HDEL", "glory_rstat", body.id])
          ]);
        } catch (e) {}
        if (target) {
          const ids = [target.logo, target.cover].concat(target.screenshots || []).map(mediaId).filter(Boolean);
          await Promise.all([...new Set(ids)].map(id => redis(["DEL", "img:" + id])));
        }
        return res.status(200).json({ ok: true });
      }
      if (body.action === "premium") {
        const next = games.map(g => (g.id === body.id ? Object.assign({}, g, { premium: body.premium === true }) : g));
        await setJson(KEY, next);
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "Action inconnue." });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Méthode non autorisée." });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
};
return module.exports;
})();
const handleImage = (() => {
const module = { exports: {} };
const crypto = require("crypto");
const { hasDb, redis, verifyAdmin, readBody } = lib;
const DATA_RE = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/;
const MAX_CHARS = 520000; // ~380 Ko d'image
module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      const id = String((req.query && req.query.id) || "");
      if (!hasDb || !/^[a-f0-9]{32}$/.test(id)) return res.status(404).end();
      const raw = await redis(["GET", "img:" + id]);
      if (!raw) return res.status(404).end();
      const image = JSON.parse(raw);
      res.setHeader("Content-Type", image.mime);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.status(200).send(Buffer.from(image.data, "base64"));
    }
    if (req.method === "POST") {
      res.setHeader("Cache-Control", "no-store");
      if (!hasDb) return res.status(500).json({ error: "Base de données non configurée (Upstash Redis dans Vercel > Storage)." });
      const body = readBody(req);
      if (!(await verifyAdmin(body.idToken))) {
        return res.status(401).json({ error: "Accès refusé : reconnecte-toi avec le compte admin." });
      }
      const dataUrl = String(body.dataUrl || "");
      if (dataUrl.length > MAX_CHARS) return res.status(413).json({ error: "Image trop lourde." });
      const m = DATA_RE.exec(dataUrl);
      if (!m) return res.status(400).json({ error: "Format d'image invalide (PNG, JPEG ou WebP)." });
      const id = crypto.randomBytes(16).toString("hex");
      await redis(["SET", "img:" + id, JSON.stringify({ mime: m[1], data: m[2] })]);
      return res.status(200).json({ url: "/api/image?id=" + id });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Méthode non autorisée." });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
};
return module.exports;
})();
const handleNotifications = (() => {
const module = { exports: {} };
const { hasDb, getJson, setJson, verifyAdmin, text, readBody, pushNotification, NOTIF_KEY } = lib;
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!hasDb) {
    if (req.method === "GET") return res.status(200).json([]);
    return res.status(500).json({ error: "Base de données non configurée (Upstash Redis dans Vercel > Storage)." });
  }
  try {
    if (req.method === "GET") return res.status(200).json(await getJson(NOTIF_KEY, []));
    if (req.method === "POST") {
      const body = readBody(req);
      if (!(await verifyAdmin(body.idToken))) {
        return res.status(401).json({ error: "Accès refusé : reconnecte-toi avec le compte admin." });
      }
      if (body.action === "send") {
        if (!text(body.title, 80)) return res.status(400).json({ error: "Le titre est obligatoire." });
        return res.status(200).json(await pushNotification(body));
      }
      if (body.action === "delete") {
        const list = await getJson(NOTIF_KEY, []);
        await setJson(NOTIF_KEY, list.filter(n => n.id !== body.id));
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "Action inconnue." });
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Méthode non autorisée." });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
};
return module.exports;
})();
const handleStatus = (() => {
const module = { exports: {} };
const { hasDb, redis, readBody, inspectAdmin } = lib;
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  try {
    const body = req.method === "POST" ? readBody(req) : {};
    const admin = await inspectAdmin(body.idToken);
    const out = {
      api: true,
      dbConfigured: hasDb,
      dbRead: false,
      dbWrite: null,
      dbError: "",
      adminOk: admin.ok,
      adminReason: admin.reason
    };
    if (hasDb) {
      try {
        await redis(["PING"]);
        out.dbRead = true;
        if (admin.ok) {
          await redis(["SET", "glory_health", "ok", "EX", "30"]);
          out.dbWrite = true;
        }
      } catch (e) {
        out.dbError = e.message;
        if (admin.ok) out.dbWrite = false;
      }
    }
    return res.status(200).json(out);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
};
return module.exports;
})();
const extra = (() => {
const crypto = require("crypto");
const { CLIENT_ID, hasDb, redis, getJson, setJson, verifyAdmin, text, readBody, isAdminEmail, cleanMedia } = lib;
const USERS = "glory_users";
const SUPPORT = "glory_support";
const SECRET = process.env.SESSION_SECRET || process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "glory";
const isOwner = u => !!u && isAdminEmail(u.email);
const COLORS = ["blue", "green", "black"];
const mac = s => crypto.createHmac("sha256", SECRET).update(s).digest("hex");
function makeSession(email) {
  const p = Buffer.from(email).toString("base64url") + "." + (Date.now() + 30 * 86400000);
  return p + "." + mac(p);
}
function readSession(s) {
  const a = String(s || "").split(".");
  if (a.length !== 3) return null;
  const good = Buffer.from(mac(a[0] + "." + a[1]));
  const got = Buffer.from(a[2]);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  if (Number(a[1]) < Date.now()) return null;
  return Buffer.from(a[0], "base64url").toString();
}
async function googleUser(idToken) {
  if (!idToken) return null;
  try {
    const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken));
    if (!r.ok) return null;
    const t = await r.json();
    if (t.aud !== CLIENT_ID || String(t.email_verified) !== "true" || Number(t.exp) * 1000 <= Date.now()) return null;
    return { email: String(t.email || "").toLowerCase(), name: t.name || "", picture: t.picture || "" };
  } catch (e) {
    return null;
  }
}
async function identify(body) {
  const g = await googleUser(body.idToken);
  if (g && g.email) return g;
  const email = readSession(body.session);
  return email ? { email, name: "", picture: "" } : null;
}
async function getUser(email) {
  const raw = await redis(["HGET", USERS, email]);
  try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
function planOf(u) {
  if (isOwner(u)) return "elite";
  if (!u || !u.plan || u.plan === "free") return "free";
  return u.until && u.until < Date.now() ? "free" : u.plan;
}
const guard = fn => async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Méthode non autorisée." });
  }
  if (!hasDb) return res.status(500).json({ error: "Base de données non configurée (Upstash Redis dans Vercel > Storage)." });
  try {
    return await fn(readBody(req), res);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
};
const denyAdmin = res => res.status(401).json({ error: "Accès refusé : reconnecte-toi avec le compte admin." });

// /api/me : statut d'abonnement du visiteur connecté (et enregistrement dans la liste des utilisateurs)
const me = guard(async (body, res) => {
  const who = await identify(body);
  if (!who) return res.status(401).json({ error: "Connexion requise." });
  const now = Date.now();
  let u = await getUser(who.email);
  if (!u) u = { email: who.email, plan: "free", until: 0, createdAt: now, lastSeen: 0 };
  const name = text(who.name, 80);
  if ((name && name !== u.name) || now - (u.lastSeen || 0) > 3600000) {
    if (name) u.name = name;
    if (who.picture) u.picture = text(who.picture, 300);
    u.lastSeen = now;
    await redis(["HSET", USERS, who.email, JSON.stringify(u)]);
  }
  const plan = planOf(u);
  if (plan === "elite" && COLORS.includes(body.badgeColor) && u.badgeColor !== body.badgeColor) {
    u.badgeColor = body.badgeColor;
    await redis(["HSET", USERS, who.email, JSON.stringify(u)]);
  }
  return res.status(200).json({ email: who.email, plan, until: isOwner(u) ? 0 : u.until || 0, premium: plan !== "free", badgeColor: u.badgeColor || "blue", session: makeSession(who.email) });
});

// /api/users : liste des utilisateurs et attribution des abonnements (admin)
const users = guard(async (body, res) => {
  if (!(await verifyAdmin(body.idToken))) return denyAdmin(res);
  if (body.action === "list") {
    const raw = await redis(["HGETALL", USERS]);
    const vals = Array.isArray(raw) ? raw.filter((_, i) => i % 2 === 1) : Object.values(raw || {});
    const out = [];
    vals.forEach(v => {
      try {
        const u = JSON.parse(v);
        out.push({ email: u.email, name: u.name || "", plan: planOf(u), until: isOwner(u) ? 0 : u.until || 0, badgeColor: u.badgeColor || "blue", lastSeen: u.lastSeen || 0, createdAt: u.createdAt || 0 });
      } catch (e) {}
    });
    out.sort((a, b) => b.lastSeen - a.lastSeen);
    return res.status(200).json(out);
  }
  if (body.action === "setPlan") {
    const email = text(body.email, 120).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Adresse e-mail invalide." });
    const plan = ["free", "pro", "elite"].includes(body.plan) ? body.plan : "free";
    const days = Math.max(0, Math.min(3650, parseInt(body.days, 10) || 0));
    const u = (await getUser(email)) || { email, createdAt: Date.now(), lastSeen: 0 };
    u.plan = plan;
    u.until = plan !== "free" && days ? Date.now() + days * 86400000 : 0;
    await redis(["HSET", USERS, email, JSON.stringify(u)]);
    return res.status(200).json({ ok: true, plan, until: u.until });
  }
  return res.status(400).json({ error: "Action inconnue." });
});

// /api/support : questions des joueurs et signalements de bugs
const support = guard(async (body, res) => {
  const list = await getJson(SUPPORT, []);

  if (body.action === "send" || body.action === "mine") {
    const who = await identify(body);
    if (!who) return res.status(401).json({ error: "Connexion requise : reconnecte-toi avec Google." });
    if (body.action === "mine") {
      return res.status(200).json(list.filter(i => i.email === who.email).slice(0, 30)
        .map(i => ({ id: i.id, kind: i.kind, text: i.text, createdAt: i.createdAt, reply: i.reply || "", repliedAt: i.repliedAt || 0 })));
    }
    const msg = text(body.text, 1000);
    if (msg.length < 3) return res.status(400).json({ error: "Écris un message un peu plus long." });
    if (list.filter(i => i.email === who.email && Date.now() - i.createdAt < 600000).length >= 5) {
      return res.status(429).json({ error: "Trop de messages d'un coup : réessaie dans quelques minutes." });
    }
    const u = await getUser(who.email);
    list.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      kind: body.kind === "bug" ? "bug" : "question",
      email: who.email,
      name: who.name || (u && u.name) || who.email.split("@")[0],
      plan: planOf(u || { email: who.email }),
      badgeColor: (u && u.badgeColor) || "blue",
      text: msg,
      page: text(body.page, 80),
      createdAt: Date.now(),
      reply: "",
      repliedAt: 0
    });
    await setJson(SUPPORT, list.slice(0, 300));
    return res.status(200).json({ ok: true });
  }

  if (!(await verifyAdmin(body.idToken))) return denyAdmin(res);
  if (body.action === "list") return res.status(200).json(list);
  if (body.action === "reply") {
    const item = list.find(i => i.id === body.id);
    if (!item) return res.status(404).json({ error: "Message introuvable." });
    item.reply = text(body.text, 1000);
    item.repliedAt = item.reply ? Date.now() : 0;
    await setJson(SUPPORT, list);
    return res.status(200).json({ ok: true });
  }
  if (body.action === "delete") {
    await setJson(SUPPORT, list.filter(i => i.id !== body.id));
    return res.status(200).json({ ok: true });
  }
  return res.status(400).json({ error: "Action inconnue." });
});

// /api/online : compteur de visiteurs en ligne (battement toutes les 60 s) et chiffres pour l'admin
const online = guard(async (body, res) => {
  const now = Date.now();
  if (body.action === "count") {
    if (!(await verifyAdmin(body.idToken))) return denyAdmin(res);
    await redis(["ZREMRANGEBYSCORE", "glory_online", "-inf", String(now - 600000)]);
    const [on, total] = await Promise.all([redis(["ZCOUNT", "glory_online", String(now - 120000), "+inf"]), redis(["HLEN", USERS])]);
    return res.status(200).json({ online: Number(on) || 0, accounts: Number(total) || 0 });
  }
  const vid = String(body.vid || "");
  if (!/^[a-z0-9]{8,40}$/i.test(vid)) return res.status(400).json({ error: "Identifiant invalide." });
  const [, seq] = await Promise.all([redis(["ZADD", "glory_online", String(now), vid]), redis(["GET", "glory_chat_seq"])]);
  if (Math.random() < 0.02) await redis(["ZREMRANGEBYSCORE", "glory_online", "-inf", String(now - 600000)]);
  return res.status(200).json({ ok: true, chatSeq: Number(seq) || 0 });
});

// /api/chat : discussion publique (texte + photo). Lecture libre, écriture réservée aux connectés.
const CHAT = "glory_chat";
const CHAT_SEQ = "glory_chat_seq";
const IMG_URL = /^\/api\/image\?id=[a-f0-9]{32}$/;
const chat = guard(async (body, res) => {
  if (body.action === "list") {
    const after = Number(body.after) || 0;
    const rows = (await redis(["LRANGE", CHAT, "0", "59"])) || [];
    const items = rows.map(r => { try { return JSON.parse(r); } catch (e) { return null; } })
      .filter(m => m && m.n > after).reverse();
    const mine = readSession(body.session);
    const emails = [...new Set(items.map(m => m.email))];
    const found = emails.length ? (await redis(["HMGET", USERS, ...emails])) || [] : [];
    const info = {};
    emails.forEach((e, i) => {
      let u = null;
      try { u = found[i] ? JSON.parse(found[i]) : null; } catch (x) {}
      info[e] = { plan: planOf(u || { email: e }), color: (u && u.badgeColor) || "blue" };
    });
    return res.status(200).json({
      seq: items.length ? items[items.length - 1].n : after,
      messages: items.map(m => ({
        n: m.n, id: m.id, name: m.name, text: m.text, image: m.image || "", createdAt: m.createdAt,
        topic: !!m.topic, staff: isAdminEmail(m.email),
        plan: info[m.email].plan, badgeColor: info[m.email].color, mine: !!mine && m.email === mine
      }))
    });
  }

  if (body.action === "send") {
    const who = await identify(body);
    if (!who) return res.status(401).json({ error: "Connexion requise : reconnecte-toi avec Google." });
    const msg = text(body.text, 500);
    const image = IMG_URL.test(String(body.image || "")) ? String(body.image) : "";
    if (!msg && !image) return res.status(400).json({ error: "Message vide." });
    const free = await redis(["SET", "glory_rl:" + who.email, "1", "EX", "2", "NX"]);
    if (!free) return res.status(429).json({ error: "Doucement : attends une seconde entre deux messages." });
    const u = await getUser(who.email);
    const n = Number(await redis(["INCR", CHAT_SEQ]));
    const item = {
      n, id: n.toString(36) + Math.random().toString(36).slice(2, 6), email: who.email,
      name: text(who.name || (u && u.name) || who.email.split("@")[0], 40), text: msg, image, createdAt: Date.now(),
      topic: !!body.topic && isAdminEmail(who.email) // « sujet de discussion » : réservé à l'équipe
    };
    await redis(["LPUSH", CHAT, JSON.stringify(item)]);
    await redis(["LTRIM", CHAT, "0", "199"]);
    return res.status(200).json({ ok: true, n });
  }

  if (body.action === "delete") {
    if (!(await verifyAdmin(body.idToken))) return denyAdmin(res);
    const rows = (await redis(["LRANGE", CHAT, "0", "199"])) || [];
    const hit = rows.find(r => { try { return JSON.parse(r).id === body.id; } catch (e) { return false; } });
    if (hit) await redis(["LREM", CHAT, "1", hit]);
    return res.status(200).json({ ok: true });
  }
  return res.status(400).json({ error: "Action inconnue." });
});

// /api/chatimg : photo envoyée dans la discussion (réservée aux connectés, conservée 30 jours)
const IMG_DATA = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/;
const chatimg = guard(async (body, res) => {
  const who = await identify(body);
  if (!who) return res.status(401).json({ error: "Connexion requise : reconnecte-toi avec Google." });
  const dataUrl = String(body.dataUrl || "");
  if (dataUrl.length > 420000) return res.status(413).json({ error: "Photo trop lourde." });
  const m = IMG_DATA.exec(dataUrl);
  if (!m) return res.status(400).json({ error: "Format invalide (PNG, JPEG ou WebP)." });
  const free = await redis(["SET", "glory_rlimg:" + who.email, "1", "EX", "8", "NX"]);
  if (!free) return res.status(429).json({ error: "Une photo à la fois : réessaie dans quelques secondes." });
  const id = crypto.randomBytes(16).toString("hex");
  await redis(["SET", "img:" + id, JSON.stringify({ mime: m[1], data: m[2] }), "EX", "2592000"]);
  return res.status(200).json({ url: "/api/image?id=" + id });
});

// /api/download : liens de téléchargement d'un jeu ; pour un jeu Premium, seulement pour les abonnés
const download = guard(async (body, res) => {
  const games = await getJson("glory_games", []);
  const game = games.find(g => g.id === body.id);
  if (!game) return res.status(404).json({ error: "Jeu introuvable." });
  if (game.premium) {
    const who = await identify(body);
    if (!who) return res.status(401).json({ error: "Connexion requise : reconnecte-toi avec Google." });
    const u = await getUser(who.email);
    if (planOf(u || { email: who.email }) === "free") return res.status(403).json({ error: "Ce jeu est réservé aux abonnés Premium." });
  }
  const files = [
    ["Télécharger l'APK", game.apkUrl],
    ["Télécharger l'OBB", game.obbUrl],
    ["Télécharger les DATA", game.dataUrl]
  ].filter(f => f[1]).map(f => ({ label: f[0], url: f[1] }));
  const links = game.downloadUrls || [];
  links.forEach((url, i) => files.push({ label: "Télécharger" + (links.length > 1 ? " (lien " + (i + 1) + ")" : ""), url }));
  return res.status(200).json({ files });
});

// ===== TÉLÉCHARGEMENTS ET AVIS =====
const DL = "glory_dl";                      // hash : id du jeu -> nombre de téléchargements
const RSTAT = "glory_rstat";                // hash : id du jeu -> {sum, count} des notes
const dlBy = id => "glory_dlby:" + id;      // set : e-mails des joueurs qui ont téléchargé ce jeu
const revKey = id => "glory_rev:" + id;     // hash : e-mail -> avis
const GAME_ID = /^[a-z0-9-]{1,60}$/;
const toObj = raw => {
  if (Array.isArray(raw)) { const o = {}; for (let i = 0; i < raw.length; i += 2) o[raw[i]] = raw[i + 1]; return o; }
  return raw || {};
};
const rid = email => mac("rid:" + email).slice(0, 12);

async function findGame(id) {
  if (!GAME_ID.test(String(id || ""))) return null;
  const games = await getJson("glory_games", []);
  return games.find(g => g.id === id) || null;
}

async function ratingOf(id) {
  let st = { sum: 0, count: 0 };
  try { const raw = await redis(["HGET", RSTAT, id]); if (raw) st = JSON.parse(raw); } catch (e) {}
  return { rating: st.count ? Math.round((st.sum / st.count) * 10) / 10 : 0, count: st.count || 0 };
}

async function recompute(id) {
  let sum = 0, count = 0;
  Object.values(toObj(await redis(["HGETALL", revKey(id)]))).forEach(v => {
    try { const r = JSON.parse(v); if (r.rating) { sum += r.rating; count++; } } catch (e) {}
  });
  await redis(["HSET", RSTAT, id, JSON.stringify({ sum, count })]);
  return ratingOf(id);
}

// /api/track : un joueur connecté a lancé un téléchargement (chaque clic est compté)
const track = guard(async (body, res) => {
  const id = String(body.id || "");
  const game = await findGame(id);
  if (!game) return res.status(404).json({ error: "Jeu introuvable." });
  const who = await identify(body);
  if (!who) return res.status(401).json({ error: "Connexion requise : reconnecte-toi avec Google." });
  if (game.premium) {
    const u = await getUser(who.email);
    if (planOf(u || { email: who.email }) === "free") return res.status(403).json({ error: "Ce jeu est réservé aux abonnés Premium." });
  }
  // Chaque clic de téléchargement compte (seul un double-clic en moins de 2 s est ignoré)
  const first = await redis(["SET", "glory_dlrl:" + id + ":" + who.email, "1", "EX", "2", "NX"]);
  await redis(["SADD", dlBy(id), who.email]);
  const downloads = first ? Number(await redis(["HINCRBY", DL, id, "1"])) : Number(await redis(["HGET", DL, id])) || 0;
  return res.status(200).json({ ok: true, counted: !!first, downloads });
});

// /api/gamestats : nombre de téléchargements et note moyenne (public). Avec "id" : un jeu ; sans : tous.
const gamestats = guard(async (body, res) => {
  const dl = toObj(await redis(["HGETALL", DL]));
  const rs = toObj(await redis(["HGETALL", RSTAT]));
  const one = k => {
    let s = { sum: 0, count: 0 };
    try { if (rs[k]) s = JSON.parse(rs[k]); } catch (e) {}
    return { downloads: Number(dl[k]) || 0, rating: s.count ? Math.round((s.sum / s.count) * 10) / 10 : 0, count: s.count || 0 };
  };
  if (body.id) return res.status(200).json(one(String(body.id)));
  const out = {};
  new Set([...Object.keys(dl), ...Object.keys(rs)]).forEach(k => { out[k] = one(k); });
  return res.status(200).json({ stats: out });
});

// /api/reviews : avis des joueurs (lecture libre ; seuls ceux qui ont téléchargé le jeu peuvent noter)
const reviews = guard(async (body, res) => {
  const id = String(body.id || "");
  if (!(await findGame(id))) return res.status(404).json({ error: "Jeu introuvable." });
  const key = revKey(id);

  if (body.action === "list") {
    const who = await identify(body);
    let items = [];
    Object.values(toObj(await redis(["HGETALL", key]))).forEach(v => { try { items.push(JSON.parse(v)); } catch (e) {} });
    items.sort((a, b) => b.createdAt - a.createdAt);
    items = items.slice(0, 100);
    const emails = items.map(r => r.email);
    const found = emails.length ? (await redis(["HMGET", USERS, ...emails])) || [] : [];
    const out = items.map((r, i) => {
      let u = null;
      try { u = found[i] ? JSON.parse(found[i]) : null; } catch (e) {}
      return {
        rid: rid(r.email), name: r.name, rating: r.rating, text: r.text, createdAt: r.createdAt,
        plan: planOf(u || { email: r.email }), badgeColor: (u && u.badgeColor) || "blue", mine: !!who && r.email === who.email
      };
    });
    const st = await ratingOf(id);
    const canReview = !!who && Number(await redis(["SISMEMBER", dlBy(id), who.email])) === 1;
    return res.status(200).json({ loggedIn: !!who, canReview, rating: st.rating, count: st.count, reviews: out });
  }

  if (body.action === "send") {
    const who = await identify(body);
    if (!who) return res.status(401).json({ error: "Connexion requise : reconnecte-toi avec Google." });
    const rating = Math.round(Number(body.rating));
    if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: "Choisis une note de 1 à 5 étoiles." });
    if (Number(await redis(["SISMEMBER", dlBy(id), who.email])) !== 1) {
      return res.status(403).json({ error: "Télécharge d'abord le jeu : seuls les joueurs qui l'ont téléchargé peuvent donner leur avis." });
    }
    const free = await redis(["SET", "glory_rlrev:" + who.email, "1", "EX", "5", "NX"]);
    if (!free) return res.status(429).json({ error: "Doucement : réessaie dans quelques secondes." });
    const u = await getUser(who.email);
    let created = Date.now();
    try { const prev = await redis(["HGET", key, who.email]); if (prev) created = JSON.parse(prev).createdAt || created; } catch (e) {}
    const item = {
      email: who.email, name: text(who.name || (u && u.name) || who.email.split("@")[0], 40),
      rating, text: text(body.text, 500), createdAt: created, updatedAt: Date.now()
    };
    await redis(["HSET", key, who.email, JSON.stringify(item)]);
    return res.status(200).json(Object.assign({ ok: true }, await recompute(id)));
  }

  if (body.action === "delete") {
    const who = await identify(body);
    const isAdmin = await verifyAdmin(body.idToken);
    if (!who && !isAdmin) return res.status(401).json({ error: "Connexion requise." });
    const hit = Object.keys(toObj(await redis(["HGETALL", key]))).find(em => rid(em) === String(body.rid || ""));
    if (!hit) return res.status(404).json({ error: "Avis introuvable." });
    if (!isAdmin && !(who && who.email === hit)) return res.status(403).json({ error: "Tu ne peux supprimer que ton propre avis." });
    await redis(["HDEL", key, hit]);
    return res.status(200).json(Object.assign({ ok: true }, await recompute(id)));
  }
  return res.status(400).json({ error: "Action inconnue." });
});


// ===== CONCOURS (géré depuis l'administration) =====
const CONTEST_KEY = "glory_contest";
const contestEntries = id => "glory_contest_e:" + id;
const contest = guard(async (body, res) => {
  const act = String(body.action || "get");
  let c = await getJson(CONTEST_KEY, null);
  const pub = async who => {
    if (!c) return { contest: null };
    const key = contestEntries(c.id);
    const count = Number(await redis(["HLEN", key])) || 0;
    const joined = who ? Number(await redis(["HEXISTS", key, who.email])) === 1 : false;
    return { contest: { id: c.id, title: c.title, prize: c.prize, description: c.description, rules: c.rules, image: c.image, endsAt: c.endsAt, winner: c.winner ? { name: c.winner.name, at: c.winner.at } : null }, count, joined };
  };
  if (act === "get") return res.status(200).json(await pub(await identify(body)));
  if (act === "join") {
    const who = await identify(body);
    if (!who || !who.email) return res.status(401).json({ error: "Connecte-toi pour participer." });
    if (!c) return res.status(404).json({ error: "Aucun concours en cours." });
    if (c.winner) return res.status(400).json({ error: "Ce concours est terminé." });
    if (c.endsAt && c.endsAt < Date.now()) return res.status(400).json({ error: "Ce concours est terminé." });
    await redis(["HSETNX", contestEntries(c.id), who.email, JSON.stringify({ name: text(who.name || who.email.split("@")[0], 40), at: Date.now() })]);
    return res.status(200).json(Object.assign({ ok: true }, await pub(who)));
  }
  if (!(await verifyAdmin(body.idToken))) return res.status(401).json({ error: "Accès refusé : reconnecte-toi avec le compte admin." });
  if (act === "save") {
    const title = text(body.title, 90);
    if (!title) return res.status(400).json({ error: "Donne un titre au concours." });
    const ends = body.endsAt ? Number(body.endsAt) : 0;
    const same = c && body.id && c.id === body.id;
    c = {
      id: same ? c.id : "k" + crypto.randomBytes(5).toString("hex"),
      title, prize: text(body.prize, 120), description: text(body.description, 700), rules: text(body.rules, 700),
      image: cleanMedia(body.image), endsAt: isFinite(ends) && ends > 0 ? ends : 0,
      winner: same ? c.winner || null : null, winnerEmail: same ? c.winnerEmail || "" : "", createdAt: same ? c.createdAt : Date.now()
    };
    await setJson(CONTEST_KEY, c);
    return res.status(200).json({ ok: true });
  }
  if (act === "clear") {
    if (c) await redis(["DEL", contestEntries(c.id)]);
    await redis(["DEL", CONTEST_KEY]);
    return res.status(200).json({ ok: true });
  }
  if (!c) return res.status(404).json({ error: "Aucun concours." });
  if (act === "entries") {
    const flat = (await redis(["HGETALL", contestEntries(c.id)])) || [];
    const list = [];
    for (let i = 0; i < flat.length; i += 2) { let v = {}; try { v = JSON.parse(flat[i + 1]); } catch (e) {} list.push({ email: flat[i], name: v.name || "", at: v.at || 0 }); }
    return res.status(200).json({ entries: list.sort((a, b) => b.at - a.at), winner: c.winner ? Object.assign({ email: c.winnerEmail }, c.winner) : null });
  }
  if (act === "draw") {
    const keys = (await redis(["HKEYS", contestEntries(c.id)])) || [];
    if (!keys.length) return res.status(400).json({ error: "Aucun participant pour l'instant." });
    const email = keys[crypto.randomInt(keys.length)];
    let v = {}; try { v = JSON.parse(await redis(["HGET", contestEntries(c.id), email])); } catch (e) {}
    c.winner = { name: v.name || email.split("@")[0], at: Date.now() };
    c.winnerEmail = email;
    await setJson(CONTEST_KEY, c);
    return res.status(200).json({ ok: true, winner: { email, name: c.winner.name } });
  }
  return res.status(400).json({ error: "Action inconnue." });
});

// ===== TOURNOI (candidatures, acceptation par l'admin, matchs) =====
const TOURNEY = "glory_tourney:esfl2027";
const tOpenKey = "glory_tourney_open";
const parseT = raw => { try { return JSON.parse(raw); } catch (e) { return null; } };
// Photo du joueur (facultative), réduite par le navigateur avant l'envoi
function readPhoto(v) {
  const s = String(v || "");
  if (!s) return null;
  if (s.length > 420000) throw new Error("Photo trop lourde.");
  const m = IMG_DATA.exec(s);
  if (!m) return null;
  return { mime: m[1], data: m[2] };
}
async function savePhoto(img, old) {
  const id = crypto.randomBytes(16).toString("hex");
  await redis(["SET", "img:" + id, JSON.stringify(img)]);
  await dropPhoto(old);
  return "/api/image?id=" + id;
}
async function dropPhoto(url) {
  const m = /^\/api\/image\?id=([a-f0-9]{32})$/.exec(String(url || ""));
  if (m) await redis(["DEL", "img:" + m[1]]);
}
const tourney = guard(async (body, res) => {
  const act = String(body.action || "get");
  const flat = (await redis(["HGETALL", TOURNEY])) || [];
  const all = [];
  for (let i = 0; i < flat.length; i += 2) { const v = parseT(flat[i + 1]); if (v) all.push(Object.assign({ email: flat[i] }, v)); }
  const open = (await redis(["GET", tOpenKey])) !== "0";
  const mineOf = em => { const m = all.find(x => x.email === em); return m ? { nom: m.nom, postnom: m.postnom, team: m.team, status: m.status, match: m.match || "", photo: m.photo || "", at: m.at } : null; };
  const pub = who => ({
    open, count: all.filter(x => x.status !== "refused").length,
    taken: all.filter(x => x.status !== "refused").map(x => x.team),
    mine: who ? mineOf(who.email) : null
  });
  if (act === "get") return res.status(200).json(pub(await identify(body)));
  if (act === "apply") {
    const who = await identify(body);
    if (!who || !who.email) return res.status(401).json({ error: "Connecte-toi pour envoyer ta candidature." });
    if (!open) return res.status(400).json({ error: "Les inscriptions sont fermées." });
    const nom = text(body.nom, 40), postnom = text(body.postnom, 40), team = text(body.team, 40);
    if (nom.length < 2 || postnom.length < 2) return res.status(400).json({ error: "Écris ton nom et ton post-nom." });
    if (!team) return res.status(400).json({ error: "Choisis ton équipe." });
    if (all.some(x => x.email === who.email)) return res.status(400).json({ error: "Tu as déjà envoyé ta candidature." });
    if (all.some(x => x.status !== "refused" && x.team.toLowerCase() === team.toLowerCase())) return res.status(400).json({ error: "Cette équipe est déjà prise. Choisis-en une autre." });
    if (all.length >= 600) return res.status(400).json({ error: "Les inscriptions sont complètes." });
    const img = readPhoto(body.photo);
    const photo = img ? await savePhoto(img) : "";
    await redis(["HSET", TOURNEY, who.email, JSON.stringify({ nom, postnom, team, photo, name: text(who.name || "", 40), status: "pending", match: "", at: Date.now() })]);
    return res.status(200).json({ ok: true, mine: { nom, postnom, team, photo, status: "pending", match: "" } });
  }
  if (act === "photo") {
    const who = await identify(body);
    const own = who && all.find(x => x.email === who.email);
    if (!own) return res.status(401).json({ error: "Envoie d'abord ta candidature." });
    const img = readPhoto(body.photo);
    if (!img) return res.status(400).json({ error: "Choisis une image." });
    const { email: ownEmail, ...data } = own;
    data.photo = await savePhoto(img, own.photo);
    await redis(["HSET", TOURNEY, ownEmail, JSON.stringify(data)]);
    return res.status(200).json({ ok: true, mine: mineOf(ownEmail) && Object.assign(mineOf(ownEmail), { photo: data.photo }) });
  }
  const CAL = "glory_tourney_cal:esfl2027";
  const pid = em => crypto.createHash("sha256").update(em).digest("hex").slice(0, 12);
  const START = "2027-01-02T14:00"; // samedi 2 janvier 2027, heure de Kinshasa
  const iso = d => (d || START) + "+01:00";
  const limit = m => Date.parse(iso(m.date)) + 3 * 3600000 + (m.extra || 0);
  const OK = "glory_tourney_ok:esfl2027", AUTO = "glory_tourney_auto:esfl2027";
  const randomScore = () => {
    const n = () => crypto.randomInt(0, 5);
    const a1 = n(), b1 = n(), a2 = n(), b2 = n(), a = a1 + a2, b = b1 + b2;
    const tab = a !== b ? "" : crypto.randomInt(2) ? ", tab 5-4" : ", tab 4-5";
    return "Aller " + a1 + "-" + b1 + ", retour " + a2 + "-" + b2 + " (total " + a + "-" + b + tab + ")";
  };
  if (act === "join") {
    const who = await identify(body);
    const own = who && all.find(x => x.email === who.email && x.status === "accepted");
    const m = (await getJson(CAL, [])).find(x => x.id === body.id);
    if (!own || !m || (m.a !== pid(who.email) && m.b !== pid(who.email))) return res.status(403).json({ error: "Ce n'est pas ton match." });
    if (Date.now() >= limit(m)) return res.status(400).json({ error: "Le délai est dépassé." });
    await redis(["SADD", OK, m.id + ":" + pid(who.email)]);
    return res.status(200).json({ ok: true });
  }
  if (["report", "propose", "agree", "contest"].includes(act)) {
    const who = await identify(body);
    const own = who && all.find(x => x.email === who.email && x.status === "accepted");
    const cal = await getJson(CAL, []);
    const m = cal.find(x => x.id === body.id);
    const me = own && pid(who.email);
    const fail = error => res.status(400).json({ error });
    if (!m || !me || (m.a !== me && m.b !== me)) return fail("Ce n'est pas ton match.");
    if (m.score) return fail("Le score officiel est déjà enregistré.");
    if (Date.now() < Date.parse(iso(m.date))) return fail("Le match n'a pas encore commencé.");
    if (!m.prop && !m.absent && !m.net && Date.now() >= limit(m)) return fail("Le délai est dépassé. Contacte l'organisation.");
    if (act === "report") {
      if (body.type === "absent") m.absent = me; else m.net = me;
    } else if (act === "propose") {
      if (m.prop && m.prop.by !== me) return fail("Ton adversaire a déjà envoyé un score : confirme-le ou conteste-le.");
      const v = [].concat(body.goals || []).map(Number);
      if (v.length !== 4 || !v.every(n => Number.isInteger(n) && n >= 0 && n <= 30)) return fail("Score invalide.");
      const a = v[0] + v[2], b = v[1] + v[3];
      let tab = "";
      if (a === b) {
        const t = [].concat(body.tab || []).map(Number);
        if (t.length !== 2 || !t.every(n => Number.isInteger(n) && n >= 0 && n <= 30) || t[0] === t[1]) return fail("Égalité : indique les tirs au but.");
        tab = ", tab " + t[0] + "-" + t[1];
      }
      m.prop = { by: me, score: "Aller " + v[0] + "-" + v[1] + ", retour " + v[2] + "-" + v[3] + " (total " + a + "-" + b + tab + ")" };
    } else {
      if (!m.prop || m.prop.by === me) return fail("Aucun score de ton adversaire à vérifier.");
      if (act === "agree") { m.score = m.prop.score; delete m.prop; delete m.absent; delete m.net; }
      else m.prop.contested = true;
    }
    await setJson(CAL, cal);
    return res.status(200).json({ ok: true });
  }
  if (act === "event") {
    const who = await identify(body);
    const admin = !!(await verifyAdmin(body.idToken));
    // Remplacement (une seule fois) : le joueur du Bayern Munich laisse sa place à Diakite, avec Arsenal
    const i = all.findIndex(x => x.team === "Bayern Munich" && x.status === "accepted");
    if (i >= 0 && await redis(["SET", "glory_tourney_swap:diakite", "1", "NX"])) {
      const old = all[i], em = "diakite91450@gmail.com";
      const entry = Object.assign({}, old, { email: em, nom: "Diakite", postnom: "", team: "Arsenal", match: "" });
      delete entry.photo;
      await redis(["HDEL", TOURNEY, old.email]);
      await redis(["HSET", TOURNEY, em, JSON.stringify(entry)]);
      const dup = all.findIndex(x => x.email === em);
      all[i] = entry;
      if (dup >= 0 && dup !== i) all.splice(dup, 1);
      const list = await getJson(CAL, []);
      list.forEach(m => { ["a", "b"].forEach(k => { if (m[k] === pid(old.email)) m[k] = pid(em); }); });
      if (list.length) await setJson(CAL, list);
    }
    const own = who && all.find(x => x.email === who.email);
    const accepted = own && own.status === "accepted";
    let cal = await getJson(CAL, []);
    // Publie le tirage au sort une seule fois, dès que les 16 équipes sont admises
    if (!cal.length) {
      const id = team => { const x = all.find(p => p.status === "accepted" && p.team === team); return x && pid(x.email); };
      const draw = [["Borussia Dortmund", "Pays-Bas"], ["Barcelona", "Manchester United"], ["Maroc", "Côte d'Ivoire"], ["Sénégal", "Real Madrid"], ["Como", "Arsenal"], ["Angleterre", "Internazionale"], ["Feyenoord Rotterdam", "RD Congo"], ["France", "Manchester City"]];
      if (draw.flat().every(id) && await redis(["SET", "glory_tourney_seeded:esfl2027", "1", "NX"])) {
        cal = draw.map(([a, b], i) => ({ id: crypto.randomBytes(6).toString("hex"), phase: "8e de finale, match " + (i + 1), a: id(a), b: id(b), date: START, score: "" }));
        await setJson(CAL, cal);
      }
    }
    // 8es de finale : 2 duels par jour, du samedi 2 au mardi 5 janvier (appliqué une seule fois)
    if (cal.length && await redis(["SET", "glory_tourney_sched:esfl2027:v3", "1", "NX"])) {
      cal.forEach(m => {
        const n = /^8e de finale, match (\d)$/.exec(m.phase);
        if (n && !m.score) m.date = "2027-01-0" + (2 + Math.floor((n[1] - 1) / 2)) + (n[1] % 2 ? "T14:00" : "T18:00");
      });
      await setJson(CAL, cal);
    }
    const show = async m => {
      let score = m.score;
      // Score proposé et non contesté : il devient officiel à la fin du délai
      if (!score && m.prop && !m.prop.contested && Date.now() >= limit(m)) score = m.prop.score;
      // Tirage au hasard seulement si personne n'a rien envoyé
      if (!score && !m.prop && !m.absent && !m.net && Date.now() >= limit(m)) {
        const field = m.id + ":" + (m.date || START);
        await redis(["HSETNX", AUTO, field, randomScore()]);
        score = await redis(["HGET", AUTO, field]);
      }
      return Object.assign({}, m, { score, date: iso(m.date), end: limit(m) });
    };
    const matches = [];
    for (const m of cal) matches.push(await show(m));

    // Tours suivants : créés dès que les deux duels précédents ont un score
    const winner = phase => {
      const m = matches.find(x => x.phase === phase);
      const r = m && /total (\d+)-(\d+)(?:, tab (\d+)-(\d+))?/.exec(m.score || "");
      if (!r) return null;
      return (+r[1] !== +r[2] ? +r[1] > +r[2] : +r[3] > +r[4]) ? m.a : m.b;
    };
    const e = n => "8e de finale, match " + n, q = n => "Quart de finale, match " + n, d = n => "Demi-finale " + n;
    const next = [
      ["q1", q(1), e(1), e(2), "2027-01-06T14:00"], ["q2", q(2), e(3), e(4), "2027-01-06T18:00"],
      ["q3", q(3), e(5), e(6), "2027-01-07T14:00"], ["q4", q(4), e(7), e(8), "2027-01-07T18:00"],
      ["d1", d(1), q(1), q(2), "2027-01-08T14:00"], ["d2", d(2), q(3), q(4), "2027-01-08T18:00"],
      ["f1", "Finale", d(1), d(2), "2027-01-09T18:00"]
    ];
    let changed = false;
    for (const [id, phase, from1, from2, date] of next) {
      const a = winner(from1), b = winner(from2);
      if (!a || !b) continue;
      let m = cal.find(x => x.id === id);
      if (!m) { m = { id, phase, a, b, date, score: "" }; cal.push(m); matches.push(await show(m)); changed = true; }
      else if (!m.score && (m.a !== a || m.b !== b)) { // score corrigé par l'admin
        m.a = a; m.b = b; changed = true;
        matches[matches.findIndex(x => x.id === id)] = await show(m);
      }
    }
    if (changed) await setJson(CAL, cal);
    return res.status(200).json({
      access: !!(accepted || admin), status: own ? own.status : null, admin,
      me: accepted ? Object.assign(mineOf(who.email), { id: pid(who.email) }) : null,
      players: all.filter(x => x.status === "accepted").map(x => ({ id: pid(x.email), name: x.nom + " " + x.postnom, team: x.team })),
      matches,
      confirmed: (await redis(["SMEMBERS", OK])) || [],
      whatsapp: !(accepted || admin) ? "" : "https://chat.whatsapp.com/EUXVFzs055h2wcSFAj32kd?s=cl&p=a&iam=2"
    });
  }
  if (!(await verifyAdmin(body.idToken))) return res.status(401).json({ error: "Accès refusé : reconnecte-toi avec le compte admin." });
  if (["calAdd", "calScore", "calDel", "calDate", "calExtra"].includes(act)) {
    let cal = await getJson(CAL, []);
    if (act === "calAdd") {
      const phase = text(body.phase, 40), a = text(body.a, 12), b = text(body.b, 12);
      if (!phase || !a || !b || a === b) return res.status(400).json({ error: "Indique la phase et deux joueurs différents." });
      cal.push({ id: crypto.randomBytes(6).toString("hex"), phase, a, b, date: text(body.date, 16), score: "" });
    } else if (act === "calDate") {
      const date = text(body.date, 16).replace(" ", "T");
      if (date.length !== 16 || isNaN(Date.parse(date + "+01:00"))) return res.status(400).json({ error: "Format attendu : 2027-01-05 18:00" });
      cal.forEach(m => { if (m.id === body.id) { m.date = date; delete m.extra; } });
    } else if (act === "calExtra") {
      cal.forEach(m => { if (m.id === body.id) { m.extra = (m.extra || 0) + 3600000; delete m.net; } });
    } else if (act === "calDel") cal = cal.filter(m => m.id !== body.id);
    else cal.forEach(m => { if (m.id === body.id) { m.score = text(body.score, 60); delete m.prop; delete m.absent; delete m.net; } });
    await setJson(CAL, cal);
    return res.status(200).json({ ok: true });
  }
  const em = String(body.email || "").toLowerCase();
  if (act === "list") return res.status(200).json({ open, list: all.sort((a, b) => b.at - a.at) });
  if (act === "open") { await redis(["SET", tOpenKey, body.open ? "1" : "0"]); return res.status(200).json({ ok: true }); }
  const cur = all.find(x => x.email === em);
  if (!cur) return res.status(404).json({ error: "Candidat introuvable." });
  const { email, ...rest } = cur;
  if (act === "status") {
    if (!["pending", "accepted", "refused"].includes(body.status)) return res.status(400).json({ error: "Statut invalide." });
    if (body.status === "accepted" && cur.status !== "accepted" && all.filter(x => x.status === "accepted").length >= 16)
      return res.status(400).json({ error: "Les 16 places sont déjà prises." });
    await redis(["HSET", TOURNEY, em, JSON.stringify(Object.assign(rest, { status: body.status }))]);
    return res.status(200).json({ ok: true });
  }
  if (act === "setmatch") { await redis(["HSET", TOURNEY, em, JSON.stringify(Object.assign(rest, { match: text(body.match, 300) }))]); return res.status(200).json({ ok: true }); }
  if (act === "remove") { await dropPhoto(cur.photo); await redis(["HDEL", TOURNEY, em]); return res.status(200).json({ ok: true }); }
  return res.status(400).json({ error: "Action inconnue." });
});

// ===== CLUBS ET LOGOS (le serveur les demande à ESPN, puis les garde 24 h) =====
const CODES = ["eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "por.1", "ned.1", "tur.1", "sco.1", "ksa.1", "usa.1", "caf.champions"];
const clubs = async (req, res) => {
  const code = String((req.query && req.query.code) || "");
  if (!CODES.includes(code)) return res.status(400).json({ error: "Championnat inconnu." });
  const key = "glory_clubs:" + code;
  try {
    const saved = hasDb ? await getJson(key, null) : null;
    if (saved && Date.now() - saved.at < 86400000) return res.status(200).json({ list: saved.list });
    try {
      const r = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/" + code + "/teams");
      if (!r.ok) throw new Error("ESPN a répondu " + r.status);
      const d = await r.json();
      const list = d.sports[0].leagues[0].teams
        .map(x => ({ n: String(x.team.displayName).slice(0, 40), logo: ((x.team.logos || [])[0] || {}).href || "" }))
        .sort((a, b) => a.n.localeCompare(b.n));
      if (!list.length) throw new Error("Liste vide.");
      if (hasDb) await setJson(key, { at: Date.now(), list });
      return res.status(200).json({ list });
    } catch (e) {
      if (saved) return res.status(200).json({ list: saved.list });
      throw e;
    }
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
};

return { me, users, support, online, chat, chatimg, download, track, gamestats, reviews, contest, tourney, clubs };
})();
const handlePush = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const { hasDb, redis, readBody, vapid, subId, PUSH_KEY } = lib;
  if (!hasDb) return res.status(500).json({ error: "Base de données non configurée." });
  try {
    if (req.method === "GET") return res.status(200).json({ key: (await vapid()).pub });
    if (req.method !== "POST") return res.status(405).json({ error: "Méthode non autorisée." });
    const body = readBody(req);
    const s = body.subscription || {};
    const ep = String(s.endpoint || "");
    if (!/^https:\/\//.test(ep) || ep.length > 700) return res.status(400).json({ error: "Abonnement invalide." });
    if (body.action === "unsubscribe") { await redis(["HDEL", PUSH_KEY, subId(ep)]); return res.status(200).json({ ok: true }); }
    if (Number(await redis(["HLEN", PUSH_KEY])) > 5000) return res.status(429).json({ error: "Trop d'abonnés." });
    await redis(["HSET", PUSH_KEY, subId(ep), JSON.stringify({ endpoint: ep })]);
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
};

const handlers = {
  games: handleGames,
  image: handleImage,
  notifications: handleNotifications,
  push: handlePush,
  contest: extra.contest,
  tourney: extra.tourney,
  clubs: extra.clubs,
  status: handleStatus,
  me: extra.me,
  users: extra.users,
  support: extra.support,
  online: extra.online,
  chat: extra.chat,
  chatimg: extra.chatimg,
  download: extra.download,
  track: extra.track,
  gamestats: extra.gamestats,
  reviews: extra.reviews
};
module.exports = async (req, res) => {
  const name = String((req.query && req.query.name) || "");
  const handler = Object.prototype.hasOwnProperty.call(handlers, name) ? handlers[name] : null;
  if (!handler) return res.status(404).json({ error: "Introuvable." });
  return handler(req, res);
};
