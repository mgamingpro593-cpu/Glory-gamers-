// PAGE ABONNEMENTS — modifie ici les avantages, les prix, la promotion et les liens de paiement
const PRO_URL = "https://huntergaming.mychariow.com/prd_iv2djqhn/checkout";
const ELITE_URL = "https://huntergaming.mychariow.com/prd_8obiw9oy/checkout";

// ---------- PROMOTION ----------
// La promo est active entre PROMO_START et PROMO_END (heure de Kinshasa, UTC+1).
// Après PROMO_END, le compte à rebours disparaît et le prix normal ("regular") est affiché :
// pense alors à remettre ce même prix sur tes pages de paiement Chariow.
const PROMO_START = new Date("2026-12-02T00:00:00+01:00").getTime();
const PROMO_END = new Date("2026-12-25T23:59:59+01:00").getTime();
const PROMO_TITLE = "🔥 Promotion de fin d'année";

// ---------- TAUX DE CHANGE (1 $ = ...), à mettre à jour de temps en temps ----------
// Relevé le 2 décembre 2026. Les prix en FC, FCFA et € sont indicatifs.
const RATES = { CDF: 2272, XOF: 592, EUR: 0.902 };

const PLANS = [
  {
    id: "free", name: "Free Gamers", price: "Gratuit", url: "",
    perks: [
      ["Accès à tous les jeux du site", true],
      ["Messagerie pour poser tes questions", true],
      ["Sans aucune publicité", false],
      ["Insigne ou badge à côté de ton nom", false],
      ["Réponses prioritaires", false]
    ]
  },
  {
    id: "pro", name: "Gamer Pro 💎", usd: 1.03, regular: 2.23, url: PRO_URL,
    perks: [
      ["Accès à tous les jeux du site", true],
      ["Messagerie pour poser tes questions", true],
      ["Sans aucune publicité", true],
      ["Insigne 💎 à côté de ton nom", true],
      ["Réponses prioritaires", true]
    ]
  },
  {
    id: "elite", name: "Élite Gamers 👑", usd: 1.78, regular: 3.56, url: ELITE_URL, tag: "Le plus complet",
    perks: [
      ["Accès à tous les jeux du site", true],
      ["Messagerie pour poser tes questions", true],
      ["Sans aucune publicité", true],
      ["Badge certifié ✔ à côté de ton nom, couleur au choix (bleu, vert ou noir)", true],
      ["Réponses VIP : tes questions passent en tout premier", true]
    ]
  }
];

const grid = document.getElementById("planGrid");
const planNow = document.getElementById("planNow");
let currentPlan = "";
let timer = null;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

const promoActive = () => { const t = Date.now(); return t >= PROMO_START && t <= PROMO_END; };
const num = (n, d) => n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
const roundTo = (n, step) => Math.round(n / step) * step;
const usd = n => num(n, 2) + " $";

// Prix converti dans les 3 autres monnaies
function locals(amount) {
  return [
    ["FC", "≈ " + num(roundTo(amount * RATES.CDF, 50), 0) + " FC"],
    ["FCFA", "≈ " + num(roundTo(amount * RATES.XOF, 5), 0) + " FCFA"],
    ["EUR", "≈ " + num(amount * RATES.EUR, 2) + " €"]
  ];
}

// ---------- Bandeau avec compte à rebours ----------
function buildBanner() {
  const old = document.getElementById("promoBanner");
  if (old) old.remove();
  if (!promoActive()) return null;

  const box = el("section", "promo-banner");
  box.id = "promoBanner";
  const left = el("div", "promo-text");
  left.append(
    el("strong", "", PROMO_TITLE),
    el("span", "", "Prix réduits jusqu'au " + new Date(PROMO_END).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + " inclus")
  );
  const clock = el("div", "promo-clock");
  ["d", "h", "m", "s"].forEach(k => {
    const c = el("div", "promo-cell");
    const v = el("b", "", "00");
    v.id = "pc-" + k;
    c.append(v, el("small", "", { d: "jours", h: "heures", m: "min", s: "sec" }[k]));
    clock.appendChild(c);
  });
  box.append(left, clock);
  grid.parentNode.insertBefore(box, grid);
  return box;
}

function tick() {
  const left = PROMO_END - Date.now();
  if (left <= 0) {
    clearInterval(timer);
    timer = null;
    buildBanner();
    render(currentPlan);
    return;
  }
  const s = Math.floor(left / 1000);
  const parts = { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
  Object.keys(parts).forEach(k => {
    const node = document.getElementById("pc-" + k);
    if (node) node.textContent = String(parts[k]).padStart(2, "0");
  });
}

function startPromo() {
  if (timer) clearInterval(timer);
  if (buildBanner()) {
    tick();
    timer = setInterval(tick, 1000);
  }
}

// ---------- Cartes ----------
function render(current) {
  currentPlan = current;
  grid.innerHTML = "";
  const promo = promoActive();

  PLANS.forEach(p => {
    const card = el("article", "plan-card" + (p.id === current ? " current" : ""));
    if (p.tag) card.appendChild(el("span", "plan-tag", p.tag));
    card.appendChild(el("h3", "", p.name));

    if (p.usd) {
      const now = promo ? p.usd : p.regular;
      const priceRow = el("div", "plan-price-row");
      priceRow.appendChild(el("div", "plan-price", usd(now)));
      if (promo) {
        priceRow.appendChild(el("s", "plan-old", usd(p.regular)));
        priceRow.appendChild(el("span", "promo-off", "-" + Math.round((1 - p.usd / p.regular) * 100) + " %"));
      }
      card.appendChild(priceRow);

      const chips = el("div", "plan-locals");
      locals(now).forEach(([cur, label]) => chips.appendChild(el("span", "local-chip " + cur.toLowerCase(), label)));
      card.appendChild(chips);
      card.appendChild(el("small", "profile-note", "Prix indicatifs en FC, FCFA et €. Le montant exact s'affiche sur la page de paiement."));
    } else {
      card.appendChild(el("div", "plan-price", p.price));
    }

    const ul = el("ul", "plan-perks");
    p.perks.forEach(([label, ok]) => ul.appendChild(el("li", ok ? "" : "no", (ok ? "✅ " : "✖ ") + label)));
    card.appendChild(ul);

    if (p.id === current) {
      card.appendChild(el("p", "profile-note", "✔ C'est ton abonnement actuel"));
    } else if (p.url) {
      const a = el("a", "detail-download", "Choisir " + p.name.replace(/ [^\w ]+$/, ""));
      a.href = p.url;
      a.target = "_blank";
      a.rel = "noopener";
      card.appendChild(a);
    }
    grid.appendChild(card);
  });
}

async function refresh() {
  render(currentPlan);
  if (!window.Auth || !window.Account || !Auth.getUser()) return;
  const a = await Account.status(true);
  render(a.plan);
  if (a.premium) {
    planNow.textContent = "Ton abonnement est actif " + (a.until ? "jusqu'au " + new Date(a.until).toLocaleDateString("fr-FR") : "sans limite de durée") + " : tu ne vois aucune publicité.";
    planNow.className = "auth-msg ok";
    planNow.hidden = false;
  } else {
    planNow.hidden = true;
  }
}

startPromo();
render("");
window.addEventListener("auth-changed", refresh);
window.addEventListener("load", refresh);
