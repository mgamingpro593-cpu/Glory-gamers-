// BARRE DE NAVIGATION FLOTTANTE : Accueil · Jeux · Labs · Discussion · Abonnement
// Chargée automatiquement par account.js. Pour changer les onglets : modifier la liste ITEMS.
(function () {
  if (window.__ggNav) return;
  window.__ggNav = true;

  const file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  if (file === "admin.html") return; // pas de barre dans l'espace admin
  const onHome = file === "index.html";

  const svg = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + "</svg>";
  const ITEMS = [
    { id: "home", label: "Accueil", href: onHome ? "#home" : "index.html#home",
      icon: svg('<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>') },
    { id: "discover", label: "Découvrir", href: onHome ? "#discover" : "index.html#discover",
      icon: svg('<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.1 5.1-5.1 2.1 2.1-5.1z"/>') },
    { id: "games", label: "Jeux", href: onHome ? "#games" : "index.html#games",
      icon: svg('<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r=".9"/><circle cx="18" cy="13.7" r=".9"/>') },
    { id: "chat", label: "Discuter", href: "discussion.html",
      icon: svg('<path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z"/><path d="M8 10h8"/>') },
    { id: "event", label: "Tournoi", href: "evenement.html",
      icon: svg('<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 6H4.5v1.5a3 3 0 0 0 3 3M16.5 6h3v1.5a3 3 0 0 1-3 3"/><path d="M12 13.5V17M8.5 20h7M10 17h4"/>') },
    { id: "premium", label: "Abonnement", href: "premium.html",
      icon: svg('<path d="M6.5 4h11l4 5.5L12 20.5 2.5 9.5z"/><path d="M2.5 9.5h19M9 4l3 5.5L15 4M12 9.5v11"/>') }
  ];

  const PAGE = { "support.html": "home", "game.html": "games", "discussion.html": "chat", "premium.html": "premium", "tutoriels.html": "home", "evenement.html": "event", "tournoi.html": "event" };

  const css = `
.gn{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:80;width:min(480px,calc(100% - 20px));
  transform:translateX(-50%);animation:gnIn .7s cubic-bezier(.2,.9,.2,1) both;transition:transform .35s ease,opacity .25s}
.gn.gn-hide{transform:translate(-50%,160%);opacity:0;pointer-events:none}
.gn-track{position:relative;display:flex;padding:6px;border-radius:30px;
  background:linear-gradient(180deg,#1d1d3af5,#111124f8);
  border:1px solid #ffffff1f;box-shadow:0 14px 40px #000a,0 0 0 1px #8b5cf622,0 0 36px #8b5cf62e,inset 0 1px 0 #ffffff14}
.gn-track::before{content:"";position:absolute;left:14%;right:14%;top:-1px;height:1px;pointer-events:none;
  background:linear-gradient(90deg,transparent,#00bfffcc,#8b5cf6,#ff4fa3cc,transparent)}
.gn-ind{position:absolute;top:6px;bottom:6px;left:6px;width:calc((100% - 12px) / ${ITEMS.length});border-radius:24px;pointer-events:none;
  background:linear-gradient(135deg,#8b5cf6,#5b6cf0 55%,#00a8e8);box-shadow:0 8px 22px #8b5cf688,0 0 0 1px #ffffff24 inset;
  transition:transform .45s cubic-bezier(.3,1.3,.5,1),opacity .25s}
.gn-item{position:relative;z-index:1;flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;
  height:54px;border-radius:24px;color:#a5a5c0;text-decoration:none;-webkit-tap-highlight-color:transparent;transition:color .25s,transform .15s}
.gn-item:active{transform:scale(.9)}
.gn-ico{display:grid;place-items:center;transition:transform .35s cubic-bezier(.3,1.5,.5,1)}
.gn-ico svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.gn-lbl{font:600 10px/1 'Outfit',system-ui,sans-serif;letter-spacing:.2px;white-space:nowrap}
.gn-item.on{color:#fff}
.gn-item.on .gn-ico{transform:translateY(-1px) scale(1.12)}
body.has-nav{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
body.has-nav .chat-fab{bottom:calc(96px + env(safe-area-inset-bottom,0px))}
body.has-nav .chat-box{bottom:calc(162px + env(safe-area-inset-bottom,0px))}
body.has-nav .toast-chat{bottom:calc(160px + env(safe-area-inset-bottom,0px))}
body.has-nav .dc-wrap{height:calc(100vh - 330px);min-height:340px}
:root[data-theme="light"] .gn-track{background:linear-gradient(180deg,#ffffffe6,#f3f3fae6);border-color:#dcdcea;
  box-shadow:0 14px 36px #1a1a4a26,0 0 0 1px #8b5cf61a,inset 0 1px 0 #fff}
:root[data-theme="light"] .gn-item{color:#6a6a86}
:root[data-theme="light"] .gn-item.on{color:#fff}
@keyframes gnIn{from{transform:translate(-50%,160%);opacity:0}to{transform:translate(-50%,0);opacity:1}}
@media (prefers-reduced-motion:reduce){.gn,.gn-ind,.gn-ico{animation:none!important;transition:none!important}}
`;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  const nav = document.createElement("nav");
  nav.className = "gn";
  nav.setAttribute("aria-label", "Navigation principale");
  nav.innerHTML = '<div class="gn-track"><span class="gn-ind"></span>' +
    ITEMS.map(i => '<a class="gn-item" data-id="' + i.id + '" href="' + i.href + '"><span class="gn-ico">' + i.icon +
      '</span><span class="gn-lbl">' + i.label + "</span></a>").join("") + "</div>";
  document.body.appendChild(nav);
  const feux = document.createElement("script");
  feux.src = "feux.js";
  document.body.appendChild(feux);
  document.body.classList.add("has-nav");

  const ind = nav.querySelector(".gn-ind");
  const links = Array.from(nav.querySelectorAll(".gn-item"));
  let current = null;

  function setActive(id) {
    if (id === current) return;
    current = id;
    const idx = ITEMS.findIndex(i => i.id === id);
    links.forEach(a => a.classList.toggle("on", a.dataset.id === id));
    ind.style.opacity = idx < 0 ? "0" : "1";
    if (idx >= 0) ind.style.transform = "translateX(" + idx * 100 + "%)";
  }

  // Page d'accueil : l'onglet affiché est toujours la vue réellement affichée (body[data-view])
  if (onHome) {
    const hashView = { games: "games", categories: "games", discover: "discover", popular: "discover" };
    const sync = () => setActive(document.body.dataset.view || hashView[location.hash.slice(1)] || "home");
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["data-view"] });
    window.addEventListener("hashchange", () => setTimeout(sync, 0));
    sync();
  } else {
    setActive(PAGE[file] || null);
  }

  // Le clavier s'ouvre (champ de texte) : la barre se range pour ne pas gêner
  const typing = el => el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== "checkbox" && el.type !== "file" && el.type !== "button";
  document.addEventListener("focusin", e => { if (typing(e.target)) nav.classList.add("gn-hide"); });
  document.addEventListener("focusout", () => setTimeout(() => { if (!typing(document.activeElement)) nav.classList.remove("gn-hide"); }, 120));
})();
