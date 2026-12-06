// ADMIN (ajouts) : jeu gratuit ou premium, bascule gratuit/premium dans la liste, téléchargements et notes par jeu.
// Ce fichier s'ajoute à admin.js et admin2.js sans les modifier.
(function () {
  const form = document.getElementById("gameForm");
  const list = document.getElementById("adminList");
  if (!form || !list) return;

  // 1) À l'ajout d'un jeu, on joint le choix « Gratuit / Premium » de la liste déroulante
  const realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      const url = typeof input === "string" ? input : input && input.url;
      if (/\/api\/games$/.test(url || "") && init && typeof init.body === "string") {
        const body = JSON.parse(init.body);
        if (body.action === "add" && body.game) {
          body.game.premium = !!form.elements.access && form.elements.access.value === "premium";
          init = Object.assign({}, init, { body: JSON.stringify(body) });
        }
      }
    } catch (e) {}
    return realFetch(input, init);
  };

  // 2) Dans « Jeux ajoutés » : étiquette Gratuit/Premium, téléchargements, note, bouton de bascule
  const style = document.createElement("style");
  style.textContent =
    ".gg-pill{display:inline-block;margin-left:8px;padding:2px 9px;border-radius:12px;font-size:11px;font-weight:800}" +
    ".gg-pill.free{background:#12372a;color:#7ee2a8}.gg-pill.prem{background:linear-gradient(135deg,#8b5cf6,#ff4fa3);color:#fff}" +
    ".gg-meta{display:block;margin-top:3px;color:var(--muted);font-size:12px;font-weight:400}" +
    ".admin-row button.gg-toggle{background:#29213f;color:#c8b4ff}.admin-row button.gg-toggle:hover{background:var(--purple);color:#fff}" +
    ".admin-row > span{min-width:0}";
  document.head.appendChild(style);

  let premiumById = {};
  let stats = {};

  async function refresh() {
    try {
      const games = await (await realFetch("/api/games", { cache: "no-store" })).json();
      premiumById = {};
      (Array.isArray(games) ? games : []).forEach(g => { premiumById[g.id] = !!g.premium; });
    } catch (e) {}
    try {
      const r = await realFetch("/api/gamestats", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (r.ok) stats = (await r.json()).stats || {};
    } catch (e) {}
  }

  function decorate() {
    list.querySelectorAll(".admin-row").forEach(row => {
      if (row.dataset.gg) return;
      const link = row.querySelector('a[href*="game.html?id="]');
      if (!link) return;
      row.dataset.gg = "1";
      const gid = decodeURIComponent(link.getAttribute("href").split("id=")[1] || "");
      const premium = !!premiumById[gid];
      const label = row.querySelector("span");
      const actions = row.querySelector("div");

      const pill = document.createElement("span");
      pill.className = "gg-pill " + (premium ? "prem" : "free");
      pill.textContent = premium ? "💎 Premium" : "🆓 Gratuit";
      label.appendChild(pill);

      const st = stats[gid] || { downloads: 0, rating: 0, count: 0 };
      const meta = document.createElement("small");
      meta.className = "gg-meta";
      meta.textContent = "⬇ " + st.downloads.toLocaleString("fr-FR") + " téléchargement" + (st.downloads > 1 ? "s" : "") +
        " · " + (st.count ? "★ " + st.rating.toLocaleString("fr-FR") + " (" + st.count + " avis)" : "aucun avis");
      label.appendChild(meta);

      if (actions && !/premium|gratuit/i.test(actions.textContent)) {
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "gg-toggle";
        toggle.textContent = premium ? "Passer en gratuit" : "Passer en premium";
        toggle.addEventListener("click", async () => {
          const user = window.Auth && Auth.getUser();
          if (!user || !user.token) return alert("Reconnecte-toi avec le compte admin.");
          toggle.disabled = true;
          try {
            const r = await fetch("/api/games", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "premium", id: gid, premium: !premium, idToken: user.token })
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(d.error || "Erreur du serveur (" + r.status + ").");
            if (typeof loadList === "function") loadList(); else location.reload();
          } catch (err) {
            alert(err.message);
            toggle.disabled = false;
          }
        });
        actions.insertBefore(toggle, actions.firstChild);
      }
    });
  }

  let busy = false;
  const run = async () => {
    if (busy) return;
    busy = true;
    await refresh();
    decorate();
    busy = false;
  };
  new MutationObserver(run).observe(list, { childList: true });
  run();
})();
