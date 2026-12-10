/* Publicité – uniquement pour le forfait gratuit (visiteurs non connectés inclus) */
(function () {
  if (window.__ggPub) return;
  window.__ggPub = true;
  if (/admin\.html/i.test(location.pathname)) return;

  // ===== RÉGLAGES =====
  const AD_LINK = "https://ardance.org/4/cfd00f67c4c7385ff2c69b400955b213"; // pub ouverte au clic
  const AD_SCRIPT = "https://bellnewyork.org/14/3d34ad71de499262ce49bad8dbe75665"; // script de la régie
  const COOLDOWN = 40;      // secondes entre deux pubs
  const FIRST_DELAY = 20;   // aucune pub pendant les premières secondes après l'ouverture d'une page
  const LOGIN_PAUSE = 120;  // aucune pub pendant ce temps après un clic sur connexion / compte
  // ====================

  let active = false, last = 0, pausedUntil = 0;
  const t0 = Date.now();
  // Zones où on ne montre JAMAIS de pub : connexion, compte, formulaires, navigation
  const SAFE = 'input,textarea,select,label,iframe,form,nav,.gn,[class*="login" i],[id*="login" i],[class*="auth" i],[id*="auth" i],[class*="modal" i],[class*="account" i],[id*="account" i],[class*="profile" i],[class*="avatar" i],[class*="user" i],[class*="menu" i],[class*="search" i],[class*="carousel-controls" i],[id*="g_id" i],[class*="rv-" i]';

  function loadScript() {
    const s = document.createElement("script");
    s.src = AD_SCRIPT;
    s.async = true;
    s.setAttribute("data-cfasync", "false");
    document.head.appendChild(s);
  }

  function onClick(e) {
    if (!active) return;
    const now = Date.now();
    const el = e.target && e.target.closest ? e.target : null;
    if (el && (el.closest(SAFE) || /connexion|connecter|login|sign ?in|google/i.test((el.closest("button,a") || {}).textContent || ""))) {
      pausedUntil = now + LOGIN_PAUSE * 1000; // la personne se connecte : on la laisse tranquille
      return;
    }
    if (now < pausedUntil || now - t0 < FIRST_DELAY * 1000) return;
    if (!(window.Auth && Auth.getUser && Auth.getUser())) { /* visiteur non connecté : pubs moins fréquentes */ }
    if (now - last < COOLDOWN * 1000) return;
    last = now;
    // La pub s'ouvre dans un nouvel onglet ; le clic de la personne continue ensuite normalement
    try { window.open(AD_LINK, "_blank", "noopener"); } catch (e) {}
  }

  function start() {
    const st = window.Account && Account.status ? Account.status() : Promise.resolve({ plan: "free", premium: false });
    st.then(a => {
      const free = !a || (!a.premium && a.plan !== "pro" && a.plan !== "elite");
      if (!free || active) return;
      active = true;
      loadScript();
    }).catch(() => {});
  }

  document.addEventListener("click", onClick, true);
  window.addEventListener("auth-changed", () => { active = false; start(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
