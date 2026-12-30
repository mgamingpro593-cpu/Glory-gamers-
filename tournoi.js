(function () {
  const WHATSAPP = "https://chat.whatsapp.com/CsQmuWlC4v15G5G7Rh1i0I?s=cl&p=a&iam=2";
  const ADMINS = ["glorylvz985@gmail.com", "sanzaeddy04@gmail.com"];
  // Pays : les 48 qualifiés de la Coupe du monde 2026 (nom:code du drapeau)
  const flags = txt => txt.split(",").map(x => { const [n, c] = x.split(":"); return { n, logo: "https://flagcdn.com/w80/" + c + ".png" }; });
  const PAYS = flags("Afrique du Sud:za,Algérie:dz,Allemagne:de,Angleterre:gb-eng,Arabie saoudite:sa,Argentine:ar,Australie:au,Autriche:at,Belgique:be,Bosnie-Herzégovine:ba,Brésil:br,Canada:ca,Cap-Vert:cv,Colombie:co,Corée du Sud:kr,Côte d'Ivoire:ci,Croatie:hr,Curaçao:cw,Écosse:gb-sct,Égypte:eg,Équateur:ec,Espagne:es,États-Unis:us,France:fr,Ghana:gh,Haïti:ht,Irak:iq,Iran:ir,Japon:jp,Jordanie:jo,Maroc:ma,Mexique:mx,Norvège:no,Nouvelle-Zélande:nz,Ouzbékistan:uz,Panama:pa,Paraguay:py,Pays-Bas:nl,Portugal:pt,Qatar:qa,RD Congo:cd,Sénégal:sn,Suède:se,Suisse:ch,Tchéquie:cz,Tunisie:tn,Turquie:tr,Uruguay:uy");
  const AUTRES_PAYS = flags("Italie:it,Cameroun:cm,Nigeria:ng,Mali:ml");

  // Clubs : liste de la saison en cours et logos, chargés depuis ESPN
  const LEAGUES = [["Premier League", "eng.1"], ["La Liga", "esp.1"], ["Serie A", "ita.1"], ["Bundesliga", "ger.1"], ["Ligue 1", "fra.1"], ["Liga Portugal", "por.1"], ["Eredivisie", "ned.1"], ["Turquie", "tur.1"], ["Écosse", "sco.1"], ["Arabie saoudite", "ksa.1"], ["MLS", "usa.1"], ["Ligue des champions d'Afrique", "caf.champions"]];
  // Clubs africains : pour afficher leur logo, mets l'image dans le dossier "logos" (sinon initiales)
  const AFRIQUE = ["TP Mazembe", "AS Vita Club", "Al Ahly", "Zamalek", "Wydad Casablanca", "Raja Casablanca"]
    .map(n => ({ n, logo: "logos/" + n.toLowerCase().replace(/ /g, "-") + ".png" }));

  const clubs = {};
  const groups = () => [["Coupe du monde 2026", PAYS], ["Autres pays", AUTRES_PAYS]]
    .concat(LEAGUES.map(([g]) => [g, clubs[g]]), [["Autres clubs africains", AFRIQUE.filter(a => !(clubs["Ligue des champions d'Afrique"] || []).some(c => c.n.toLowerCase() === a.n.toLowerCase()))]]);

  async function loadLeague([name, code]) {
    const key = "gg_club_" + code;
    let old = null;
    try { old = JSON.parse(localStorage.getItem(key)); } catch (e) {}
    if (old && Date.now() - old.at < 86400000) { clubs[name] = old.list; return; }
    try {
      const r = await fetch("/api/clubs?code=" + code);
      const list = (await r.json()).list;
      if (!r.ok || !list || !list.length) throw new Error("vide");
      clubs[name] = list;
      try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), list })); } catch (e) {}
    } catch (e) {
      clubs[name] = old ? old.list : null;
    }
  }

  const view = document.getElementById("tnView");
  const adminBox = document.getElementById("tnAdmin");
  let state = { open: true, count: 0, taken: [], mine: null };
  let team = "";
  let photo = "";

  // La photo est réduite dans le téléphone avant l'envoi
  function shrink(file) {
    return new Promise((ok, ko) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 600 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("Impossible de lire cette photo. Essaie une autre.")); };
      img.src = url;
    });
  }
  const photoField = label => '<label class="tn-photo">' + label + '<input type="file" id="tnPhoto" accept="image/*"></label>';

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const user = () => (window.Auth && Auth.getUser && Auth.getUser()) || null;
  const isAdmin = () => { const u = user(); return !!(u && u.email && ADMINS.includes(String(u.email).toLowerCase())); };

  async function api(body, adminCall) {
    const u = user();
    if (!adminCall && window.Account && Account.api) return Account.api("/api/tourney", body);
    const r = await fetch("/api/tourney", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ idToken: u && u.token }, body)) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Erreur");
    return d;
  }

  // Logo ou drapeau d'une équipe ; initiales si l'image manque
  const initials = n => String(n).split(/[\s-]+/).map(w => w[0]).join("").slice(0, 3).toUpperCase();
  function emblem(n) {
    const t = groups().flatMap(g => g[1] || []).find(x => x.n === n);
    return '<span class="tn-logo" data-logo="' + esc(n) + '" data-i="' + esc(initials(n || "?")) + '">' +
      (t && t.logo ? '<img src="' + esc(t.logo) + '" alt="" loading="lazy">' : "") + "</span>";
  }
  document.addEventListener("error", e => { if (e.target.closest && e.target.closest(".tn-logo")) e.target.remove(); }, true);
  const paintLogos = () => document.querySelectorAll(".tn-recap .tn-logo, .tn-adm .tn-logo").forEach(el => { el.outerHTML = emblem(el.dataset.logo); });

  const WA = '<a class="sup-btn tn-wa" href="' + WHATSAPP + '" target="_blank" rel="noopener">Rejoindre le groupe WhatsApp</a>';

  function render() {
    const m = state.mine;
    if (m) {
      const st = {
        pending: ['⏳', 'Votre candidature a été envoyée', 'Merci de rester informé ici.', "tn-pending"],
        accepted: ['✅', 'Candidature acceptée !', 'Bienvenue dans le tournoi. Tes matchs apparaissent ci-dessous.', "tn-ok"],
        refused: ['❌', 'Candidature refusée', "Ta candidature n'a pas été retenue cette fois.", "tn-no"]
      }[m.status] || [];
      view.innerHTML = '<section class="tn-card ' + st[3] + '">' + (m.photo ? '<img class="tn-face" src="' + esc(m.photo) + '" alt="Ta photo">' : '<div class="tn-ico">' + st[0] + "</div>") + "<h2>" + st[1] + "</h2><p>" + st[2] + "</p>" +
        '<div class="tn-recap"><div><small>Nom</small><b>' + esc(m.nom) + "</b></div><div><small>Post-nom</small><b>" + esc(m.postnom) + "</b></div><div><small>Équipe</small>" + emblem(m.team) + "<b>" + esc(m.team) + "</b></div></div>" +
        (m.status === "accepted" ? '<div class="tn-match"><small>⚽ Ton match</small><p>' + (m.match ? esc(m.match) : "Le programme de tes matchs sera publié ici très bientôt.") + "</p></div>" : "") +
        (m.status !== "refused" ? photoField(m.photo ? "Changer ma photo" : "Ajouter ma photo") + '<p class="ct-msg" id="tnMsg" hidden></p>' + WA : "") + "</section>";
      const input = document.getElementById("tnPhoto");
      if (input) input.onchange = async () => {
        if (!input.files[0]) return;
        try {
          const d = await api({ action: "photo", photo: await shrink(input.files[0]) });
          state.mine = d.mine; render(); renderAdmin();
        } catch (e) { const msg = document.getElementById("tnMsg"); msg.textContent = e.message; msg.hidden = false; }
      };
      return;
    }
    if (!state.open) { view.innerHTML = '<section class="tn-card"><div class="tn-ico">🔒</div><h2>Inscriptions fermées</h2><p>Reste connecté pour le prochain tournoi.</p>' + WA + "</section>"; return; }
    view.innerHTML = '<form class="tn-card" id="tnForm" autocomplete="off"><h2>Candidature</h2><p>Remplis le formulaire pour participer. <b>' + state.count + "</b> candidature(s) déjà envoyée(s).</p>" +
      '<label>Nom<input id="tnNom" maxlength="40" required placeholder="Ton nom"></label>' +
      '<label>Post-nom<input id="tnPost" maxlength="40" required placeholder="Ton post-nom"></label>' +
      photoField("Ta photo (facultatif)") + '<img class="tn-face" id="tnFace" alt="Aperçu de ta photo"' + (photo ? ' src="' + photo + '"' : " hidden") + ">" +
      '<div class="tn-lbl">Choisis ton équipe <span id="tnPick">' + (team ? "— " + esc(team) : "") + "</span></div>" +
      '<input id="tnSearch" class="tn-search" placeholder="🔍 Rechercher une équipe ou un pays">' +
      '<div class="tn-teams" id="tnTeams"></div><p class="ct-msg" id="tnMsg" hidden></p>' +
      '<button class="ct-btn" type="submit">Envoyer ma candidature</button></form>';
    drawTeams();
    document.getElementById("tnSearch").oninput = drawTeams;
    document.getElementById("tnPhoto").onchange = async ev => {
      const msg = document.getElementById("tnMsg"), face = document.getElementById("tnFace");
      if (!ev.target.files[0]) return;
      try { photo = await shrink(ev.target.files[0]); face.src = photo; face.hidden = false; msg.hidden = true; }
      catch (e) { msg.textContent = e.message; msg.hidden = false; }
    };
    document.getElementById("tnForm").onsubmit = ev => {
      ev.preventDefault();
      const msg = document.getElementById("tnMsg");
      const send = async () => {
        try {
          const d = await api({ action: "apply", nom: document.getElementById("tnNom").value, postnom: document.getElementById("tnPost").value, team, photo });
          state.mine = d.mine; render(); renderAdmin(); window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (e) { msg.textContent = e.message; msg.hidden = false; load(true); }
      };
      if (!team) { msg.textContent = "Choisis ton équipe."; msg.hidden = false; return; }
      if (window.Auth && Auth.requireLogin) Auth.requireLogin(send); else send();
    };
  }

  function drawTeams() {
    const box = document.getElementById("tnTeams"); if (!box) return;
    const q = (document.getElementById("tnSearch").value || "").toLowerCase().trim();
    const taken = state.taken.map(x => x.toLowerCase());
    let html = "";
    groups().forEach(([g, list]) => {
      if (!list) {
        if (!q) html += '<div class="tn-g">' + g + '</div><p class="tn-none">' + (list === null ? "Liste indisponible. Recharge la page." : "Chargement…") + "</p>";
        return;
      }
      const items = list.filter(x => !q || x.n.toLowerCase().includes(q));
      if (!items.length) return;
      html += '<div class="tn-g">' + g + "</div>" + items.map(x => {
        const t = taken.includes(x.n.toLowerCase());
        return '<button type="button" class="tn-t' + (x.n === team ? " on" : "") + (t ? " off" : "") + '" data-n="' + esc(x.n) + '"' + (t ? " disabled" : "") + ">" + emblem(x.n) + "<span>" + esc(x.n) + "</span>" + (t ? "<i>Prise</i>" : "") + "</button>";
      }).join("");
    });
    box.innerHTML = html || '<p class="tn-none">Aucune équipe trouvée.</p>';
    box.onclick = e => {
      const b = e.target.closest(".tn-t"); if (!b || b.disabled) return;
      team = b.dataset.n; document.getElementById("tnPick").textContent = "— " + team;
      box.querySelectorAll(".tn-t").forEach(x => x.classList.toggle("on", x.dataset.n === team));
    };
  }

  // ---------- Administration ----------
  async function renderAdmin() {
    if (!isAdmin()) { adminBox.hidden = true; return; }
    adminBox.hidden = false;
    let d;
    try { d = await api({ action: "list" }, true); } catch (e) { adminBox.innerHTML = "<h2>⚙️ Candidatures</h2><p class='ct-msg'>" + esc(e.message) + "</p>"; return; }
    const lab = { pending: "En attente", accepted: "Admis", refused: "Refusé" };
    adminBox.innerHTML = "<h2>⚙️ Candidatures (" + d.list.length + ", " + d.list.filter(x => x.status === "pending").length + ' en attente)</h2><button class="ct-btn ' + (d.open ? "alt" : "") + '" id="tnToggle">' + (d.open ? "Fermer les inscriptions" : "Rouvrir les inscriptions") + "</button>" +
      '<div class="tn-adm">' + (d.list.map(x =>
        '<div class="tn-row" data-e="' + esc(x.email) + '"><div class="tn-who">' + (x.photo ? '<img class="tn-face" src="' + esc(x.photo) + '" alt="">' : "") + '<b>' + esc(x.nom) + " " + esc(x.postnom) + '</b>' + emblem(x.team) + '<span>' + esc(x.team) + " · " + esc(x.email) + '</span><em class="st-' + x.status + '">' + lab[x.status] + "</em></div>" +
        '<div class="tn-btns"><button data-s="accepted">Admettre</button><button data-s="refused" class="no">Refuser</button><button data-s="pending" class="gr">Attente</button><button data-rm class="gr">🗑</button></div>' +
        '<input class="tn-mi" placeholder="Match (ex : 8e de finale vs Karim, 20 janv 18h)" value="' + esc(x.match || "") + '"><button class="tn-ms">Enregistrer le match</button></div>').join("") || "<p>Aucune candidature pour l'instant.</p>") + "</div>";
    document.getElementById("tnToggle").onclick = async () => { await api({ action: "open", open: !d.open }, true); load(); };
    adminBox.onclick = async e => {
      const row = e.target.closest(".tn-row"); if (!row) return;
      const email = row.dataset.e;
      try {
        if (e.target.dataset.s) await api({ action: "status", email, status: e.target.dataset.s }, true);
        else if (e.target.hasAttribute("data-rm")) { if (!confirm("Supprimer cette candidature ?")) return; await api({ action: "remove", email }, true); }
        else if (e.target.classList.contains("tn-ms")) { await api({ action: "setmatch", email, match: row.querySelector(".tn-mi").value }, true); e.target.textContent = "Enregistré ✔"; return; }
        else return;
        load();
      } catch (err) { alert(err.message); }
    };
  }

  async function load(keepForm) {
    try { state = await api({ action: "get" }); } catch (e) {}
    const nom = document.getElementById("tnNom");
    if (!(keepForm === true && nom && !state.mine)) render();
    else drawTeams();
    renderAdmin();
  }
  let last = "";
  setInterval(() => { const e = (user() || {}).email || ""; if (e !== last) { last = e; load(true); } }, 1500);
  // Le candidat en attente voit la décision sans recharger la page
  setInterval(() => { if (state.mine && state.mine.status === "pending" && !isAdmin() && document.visibilityState === "visible") load(); }, 30000);
  load();
  Promise.all(LEAGUES.map(l => loadLeague(l).then(() => { drawTeams(); paintLogos(); })));
})();
