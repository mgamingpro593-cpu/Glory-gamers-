// PAGE D'UN JEU : fiche, téléchargement, compteur de téléchargements et avis des joueurs
const root = document.getElementById("gameDetail");
const id = new URLSearchParams(window.location.search).get("id");

const MEDIA_RE = /^\/api\/image\?id=[a-f0-9]{32}$/;
const ADMIN_EMAILS = ["glorylvz985@gmail.com", "sanzaeddy04@gmail.com"]; // confort d'affichage : la suppression est vérifiée côté serveur
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "");
const safeMedia = u => (MEDIA_RE.test(String(u || "")) || /^https?:\/\//i.test(String(u || "")) ? String(u) : "");
const para = s => esc(s).replace(/\n/g, "<br>");
const $ = key => document.getElementById(key);

function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// 1 234 -> "1,2 k" ; 1 500 000 -> "1,5 M"
function short(n) {
  n = Number(n) || 0;
  const f = (v, u) => (Math.round(v * 10) / 10).toLocaleString("fr-FR") + " " + u;
  if (n >= 1e6) return f(n / 1e6, "M");
  if (n >= 1e3) return f(n / 1e3, "k");
  return String(n);
}

function stars(value) {
  const s = h("span", "stars");
  s.setAttribute("aria-label", value + " sur 5");
  for (let i = 1; i <= 5; i++) s.appendChild(h("span", "st" + (i <= Math.round(value) ? " on" : ""), "★"));
  return s;
}

root.innerHTML = '<p class="no-results">Chargement…</p>';

loadAllGames().then(games => {
  const game = games.find(g => g.id === id);
  if (!game) {
    root.innerHTML =
      '<a href="index.html#games" class="back-link">‹ Retour aux jeux</a>' +
      '<p class="no-results">Jeu introuvable.</p>';
    return;
  }
  renderGame(game);
});

function renderGame(game) {
  document.title = game.name + " - Glory Gamers";

  const en = window.Prefs && Prefs.getLang() === "en";
  const unit = en ? "GB" : "Go";
  const fmt = n => (en ? String(n) : String(n).replace(".", ","));
  const gb = n => (n ? fmt(n) + " " + unit : "");

  const shots = (game.screenshots || []).map(safeMedia).filter(Boolean);
  const logo = MEDIA_RE.test(game.logo || "") ? game.logo : "";
  const picture = logo || safeMedia(game.cover) || shots[0] || "";

  const reqs = [
    ["📱", "Android minimum", game.minAndroid ? game.minAndroid + "+" : ""],
    ["🧠", "RAM minimum", gb(game.minRam)],
    ["⚡", "RAM recommandée", gb(game.recRam)],
    ["💾", "Espace requis", gb(game.minStorage)]
  ].filter(r => r[2]);

  root.innerHTML =
    '<a href="index.html#games" class="back-link">‹ Retour aux jeux</a>' +

    '<section class="gp-hero">' +
      '<div class="gp-bg"' + (picture ? ' style="background-image:url(\'' + esc(picture) + '\')"' : "") + '></div>' +
      '<div class="gp-top">' +
        '<div class="gp-icon">' + (picture ? '<img src="' + esc(picture) + '" alt="' + esc(game.name) + '">' : "🎮") + "</div>" +
        '<div class="gp-id">' +
          '<div class="gp-tags">' +
            '<span class="tag">' + esc(game.category) + "</span>" +
            (game.premium ? '<span class="gp-badge prem">💎 PREMIUM</span>' : '<span class="gp-badge free">GRATUIT</span>') +
            (game.platform ? '<span class="gp-badge">' + esc(String(game.platform).toUpperCase()) + "</span>" : "") +
          "</div>" +
          "<h1>" + esc(game.name) + "</h1>" +
          (game.developer ? '<p class="gp-dev">' + esc(game.developer) + "</p>" : "") +
        "</div>" +
      "</div>" +

      '<div class="gp-stats">' +
        '<a class="gp-stat" href="#reviews"><strong id="gpRating">–</strong><small id="gpRatingN">Aucun avis</small></a>' +
        '<div class="gp-stat"><strong id="gpDl">–</strong><small>Téléchargés</small></div>' +
        '<div class="gp-stat"><strong>' + esc(game.size && game.size !== "-" ? game.size : "–") + "</strong><small>Taille</small></div>" +
        '<div class="gp-stat"><strong>' + esc(game.version || "–") + "</strong><small>Version</small></div>" +
      "</div>" +

      '<div class="gp-actions" id="gpActions"></div>' +
      '<a class="gp-reviews-link" href="#reviews">⭐ Voir les avis des joueurs<span id="gpRvN"></span></a>' +
      '<a class="labs-link" href="labs.html?game=' + encodeURIComponent(game.id) + '">🧪 Vérifier la compatibilité avec mon téléphone</a>' +
    "</section>" +

    (shots.length
      ? '<section class="gp-block"><h2>Captures d\'écran</h2><div class="gp-shots">' +
        shots.map((src, i) => '<button data-src="' + esc(src) + '" aria-label="Agrandir la capture ' + (i + 1) + '"><img src="' + esc(src) +
          '" alt="Capture d\'écran ' + (i + 1) + " de " + esc(game.name) + '" loading="lazy" decoding="async"></button>').join("") +
        "</div></section>"
      : "") +
    (game.description ? '<section class="gp-block"><h2>À propos du jeu</h2><p class="gp-text">' + para(game.description) + "</p></section>" : "") +
    (game.info ? '<section class="gp-block"><h2>Informations</h2><p class="gp-text">' + para(game.info) + "</p></section>" : "") +
    (reqs.length
      ? '<section class="gp-block"><h2>Configuration requise</h2><div class="gp-reqs">' +
        reqs.map(r => '<div class="gp-req"><span>' + r[0] + "</span><small>" + r[1] + "</small><strong>" + esc(r[2]) + "</strong></div>").join("") +
        "</div></section>"
      : "") +
    '<section class="gp-block" id="reviews"></section>';

  // ---------- Captures agrandies ----------
  const lightbox = $("lightbox");
  const lightboxImg = $("lightboxImg");
  const closeLightbox = () => lightbox.classList.remove("show");
  document.querySelectorAll(".gp-shots button").forEach(b => {
    b.addEventListener("click", () => {
      lightboxImg.src = b.dataset.src;
      lightbox.classList.add("show");
    });
  });
  lightbox.addEventListener("click", e => { if (e.target !== lightboxImg) closeLightbox(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeLightbox(); });

  // ---------- Compteur de téléchargements ----------
  function setDownloads(n) {
    const node = $("gpDl");
    if (!node) return;
    node.textContent = short(n);
    node.title = Number(n).toLocaleString("fr-FR") + " téléchargements";
  }

  function setRating(avg, count) {
    const node = $("gpRating");
    if (!node) return;
    node.textContent = count ? "★ " + avg.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "–";
    $("gpRatingN").textContent = count ? count + (count > 1 ? " avis" : " avis") : "Aucun avis";
    const rv = $("gpRvN");
    if (rv) rv.textContent = count ? " (" + count + ")" : " · sois le premier";
  }

  fetch("/api/gamestats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: game.id }) })
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      setDownloads(d ? d.downloads : 0);
      if (d) setRating(d.rating, d.count);
    })
    .catch(() => setDownloads(0));

  // ---------- Téléchargement ----------
  function trackDownload() {
    if (!window.Account) return;
    Account.api("/api/track", { id: game.id })
      .then(d => {
        if (d && typeof d.downloads === "number") setDownloads(d.downloads);
        loadReviews(); // le joueur peut maintenant donner son avis
      })
      .catch(() => {});
  }

  function startDownload(file) {
    Auth.requireLogin(() => {
      trackDownload();
      if (window.Ads && Ads.active()) Ads.gate(file.url, file.label);
      else window.open(file.url, "_blank", "noopener");
    });
  }

  function fileButtons(box, files) {
    box.innerHTML = "";
    if (!files.length) {
      const b = h("button", "gp-dl soon", "Lien bientôt disponible");
      b.addEventListener("click", () => alert("Le lien de téléchargement de " + game.name + " sera ajouté prochainement."));
      box.appendChild(b);
      return;
    }
    files.forEach((f, i) => {
      const b = h("button", "gp-dl" + (i ? " alt" : ""));
      b.append(h("span", "gp-dl-ico", "⬇"), h("span", "gp-dl-lbl", f.label || "Télécharger"));
      b.addEventListener("click", () => startDownload(f));
      box.appendChild(b);
    });
  }

  const actions = $("gpActions");

  if (!game.premium) {
    const files = [
      ["Télécharger l'APK", game.apkUrl],
      ["Télécharger l'OBB", game.obbUrl],
      ["Télécharger les DATA", game.dataUrl]
    ].filter(f => safeUrl(f[1])).map(f => ({ label: f[0], url: safeUrl(f[1]) }));
    const links = (game.downloadUrls || (game.downloadUrl ? [game.downloadUrl] : [])).map(safeUrl).filter(Boolean);
    links.forEach((url, i) => files.push({ label: "Télécharger" + (links.length > 1 ? " (lien " + (i + 1) + ")" : ""), url }));
    fileButtons(actions, files);
  } else {
    // Jeu premium : les liens ne sont donnés qu'aux abonnés (vérifié par le serveur)
    const lock = message => {
      actions.innerHTML = "";
      const box = h("div", "gp-lock");
      box.append(h("div", "gp-lock-ico", "💎"), h("strong", "", "Jeu réservé aux abonnés"), h("p", "", message));
      const row = h("div", "gp-lock-row");
      const go = h("a", "gp-dl", "Voir les abonnements");
      go.href = "premium.html";
      row.appendChild(go);
      if (!(window.Auth && Auth.getUser())) {
        const login = h("button", "gp-dl alt", "Se connecter");
        login.addEventListener("click", () => Auth.openLogin());
        row.appendChild(login);
      }
      box.appendChild(row);
      actions.appendChild(box);
    };

    async function premiumArea() {
      if (!(window.Auth && Auth.getUser())) return lock("Connecte-toi avec ton compte abonné pour télécharger ce jeu.");
      try {
        const info = window.Account ? await Account.status() : null;
        if (!info || !info.premium) return lock("Passe à Gamer Pro ou Élite Gamers pour télécharger ce jeu, sans publicité.");
        const d = await Account.api("/api/download", { id: game.id });
        fileButtons(actions, (d.files || []).map(f => ({ label: f.label, url: safeUrl(f.url) })).filter(f => f.url));
      } catch (e) {
        lock(e.message || "Impossible de charger le lien pour le moment.");
      }
    }
    premiumArea();
    window.addEventListener("auth-changed", premiumArea);
    window.addEventListener("account-changed", premiumArea);
  }

  // ---------- Avis ----------
  let draft = { rating: 0, text: "" };

  async function loadReviews() {
    const box = $("reviews");
    if (!box) return;
    try {
      const d = window.Account
        ? await Account.api("/api/reviews", { action: "list", id: game.id })
        : await (await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "list", id: game.id }) })).json();
      renderReviews(d);
      setRating(d.rating, d.count);
    } catch (e) {
      box.innerHTML = "";
      box.append(h("h2", "", "Avis des joueurs"), h("p", "profile-note", "Les avis ne sont pas disponibles pour le moment."));
    }
  }

  function renderReviews(d) {
    const box = $("reviews");
    box.innerHTML = "";
    box.appendChild(h("h2", "", "Avis des joueurs"));

    // Résumé : note moyenne + répartition
    const sum = h("div", "rv-summary");
    const big = h("div", "rv-big");
    big.append(h("strong", "", d.count ? d.rating.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "–"),
      stars(d.rating), h("small", "", d.count ? d.count + (d.count > 1 ? " avis" : " avis") : "Aucun avis pour le moment"));
    const bars = h("div", "rv-bars");
    for (let n = 5; n >= 1; n--) {
      const c = d.reviews.filter(r => r.rating === n).length;
      const row = h("div", "rv-bar");
      const track = h("span", "rv-track");
      const fill = h("span", "rv-fill");
      fill.style.width = (d.reviews.length ? Math.round((c / d.reviews.length) * 100) : 0) + "%";
      track.appendChild(fill);
      row.append(h("small", "", n + " ★"), track, h("small", "rv-n", String(c)));
      bars.appendChild(row);
    }
    sum.append(big, bars);
    box.appendChild(sum);

    // Formulaire
    const mine = d.reviews.find(r => r.mine);
    const formBox = h("div", "rv-formbox");
    if (!d.loggedIn) {
      formBox.append(h("p", "profile-note", "Connecte-toi pour donner ton avis."));
      const b = h("button", "btn-secondary", "Se connecter");
      b.addEventListener("click", () => Auth.openLogin());
      formBox.appendChild(b);
    } else if (!d.canReview && !mine) {
      formBox.appendChild(h("p", "profile-note", "⬇ Télécharge le jeu pour pouvoir donner ton avis : seuls les vrais joueurs peuvent noter."));
    } else {
      if (mine && !draft.rating) draft = { rating: mine.rating, text: mine.text };
      const f = h("form", "rv-form");
      f.appendChild(h("strong", "", mine ? "Modifier mon avis" : "Donne ton avis"));
      const pick = h("div", "rv-pick");
      const paint = () => pick.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", i < draft.rating));
      for (let i = 1; i <= 5; i++) {
        const b = h("button", "", "★");
        b.type = "button";
        b.setAttribute("aria-label", i + " étoile" + (i > 1 ? "s" : ""));
        b.addEventListener("click", () => { draft.rating = i; paint(); });
        pick.appendChild(b);
      }
      const ta = h("textarea");
      ta.rows = 3;
      ta.maxLength = 500;
      ta.placeholder = "Raconte ton expérience (facultatif)…";
      ta.value = draft.text;
      ta.addEventListener("input", () => { draft.text = ta.value; });
      const msg = h("p", "auth-msg");
      msg.hidden = true;
      const send = h("button", "detail-download", mine ? "Mettre à jour mon avis" : "Publier mon avis");
      send.type = "submit";
      f.append(pick, ta, send, msg);
      paint();
      f.addEventListener("submit", async e => {
        e.preventDefault();
        if (!draft.rating) { msg.textContent = "Choisis une note de 1 à 5 étoiles."; msg.className = "auth-msg error"; msg.hidden = false; return; }
        send.disabled = true;
        try {
          await Account.api("/api/reviews", { action: "send", id: game.id, rating: draft.rating, text: draft.text.trim() });
          draft = { rating: 0, text: "" };
          await loadReviews();
        } catch (err) {
          msg.textContent = err.message;
          msg.className = "auth-msg error";
          msg.hidden = false;
          send.disabled = false;
        }
      });
      formBox.appendChild(f);
    }
    box.appendChild(formBox);

    // Liste
    const list = h("div", "rv-list");
    const user = window.Auth && Auth.getUser();
    const isAdmin = !!user && ADMIN_EMAILS.includes(String(user.email || "").toLowerCase());
    d.reviews.forEach(r => {
      const item = h("article", "rv-item");
      const head = h("div", "rv-head");
      head.appendChild(h("span", "rv-avatar", (r.name || "J").trim().charAt(0).toUpperCase()));
      const who = h("div", "rv-who");
      const name = h("strong", "", r.name || "Joueur");
      const badge = window.Account && Account.badge(r.plan, r.badgeColor);
      if (badge) name.appendChild(badge);
      if (r.mine) name.appendChild(h("em", "rv-me", "toi"));
      who.append(name, h("small", "", new Date(r.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })));
      head.append(who, stars(r.rating));
      item.appendChild(head);
      if (r.text) item.appendChild(h("p", "rv-text", r.text));
      if (r.mine || isAdmin) {
        const del = h("button", "rv-del", "Supprimer");
        del.addEventListener("click", async () => {
          if (!confirm("Supprimer cet avis ?")) return;
          try { await Account.api("/api/reviews", { action: "delete", id: game.id, rid: r.rid }); draft = { rating: 0, text: "" }; loadReviews(); }
          catch (err) { alert(err.message); }
        });
        item.appendChild(del);
      }
      list.appendChild(item);
    });
    box.appendChild(list);
  }

  loadReviews();
  window.addEventListener("auth-changed", () => { draft = { rating: 0, text: "" }; loadReviews(); });
}
