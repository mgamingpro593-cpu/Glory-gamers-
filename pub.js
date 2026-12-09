/* Publicité – uniquement pour le forfait gratuit (visiteurs non connectés inclus) */
(function () {
  if (window.__ggPub) return;
  window.__ggPub = true;
  if (/admin\.html/i.test(location.pathname)) return;

  // ===== RÉGLAGES =====
  const AD_LINK = "https://ardance.org/4/cfd00f67c4c7385ff2c69b400955b213"; // pub ouverte au clic
  const AD_SCRIPT = "https://bellnewyork.org/14/3d34ad71de499262ce49bad8dbe75665"; // script de la régie
  const COOLDOWN = 3; // secondes avant que la pub se régénère (0 = pub à chaque clic)
  // ====================

  let active = false, last = 0;

  function loadScript() {
    const s = document.createElement("script");
    s.src = AD_SCRIPT;
    s.async = true;
    s.setAttribute("data-cfasync", "false");
    document.head.appendChild(s);
  }

  function onClick() {
    if (!active) return;
    const now = Date.now();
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
