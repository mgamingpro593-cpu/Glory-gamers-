(function () {
  const WHATSAPP = "https://chat.whatsapp.com/CsQmuWlC4v15G5G7Rh1i0I?s=cl&p=a&iam=2";
  const ADMINS = ["glorylvz985@gmail.com", "sanzaeddy04@gmail.com"];
  const TEAMS = {
    "Pays": ["France", "Argentine", "Brésil", "Angleterre", "Espagne", "Portugal", "Allemagne", "Italie", "Pays-Bas", "Belgique", "Croatie", "Uruguay", "Colombie", "Mexique", "États-Unis", "Japon", "Corée du Sud", "Norvège", "Suisse", "Maroc", "Sénégal", "RD Congo", "Côte d'Ivoire", "Cameroun", "Nigeria", "Ghana", "Algérie", "Égypte", "Tunisie", "Mali"],
    "Premier League": ["Arsenal", "Aston Villa", "Bournemouth", "Brentford", "Brighton", "Burnley", "Chelsea", "Crystal Palace", "Everton", "Fulham", "Leeds United", "Liverpool", "Manchester City", "Manchester United", "Newcastle", "Nottingham Forest", "Sunderland", "Tottenham", "West Ham", "Wolverhampton"],
    "La Liga": ["Real Madrid", "FC Barcelone", "Atlético de Madrid", "Séville", "Villarreal", "Real Sociedad", "Athletic Bilbao", "Real Betis", "Valence", "Girona", "Celta Vigo", "Osasuna"],
    "Serie A": ["Inter Milan", "AC Milan", "Juventus", "Naples", "AS Rome", "Lazio", "Atalanta", "Fiorentina", "Bologne", "Torino"],
    "Bundesliga": ["Bayern Munich", "Borussia Dortmund", "Bayer Leverkusen", "RB Leipzig", "VfB Stuttgart", "Eintracht Francfort", "Wolfsbourg", "Mönchengladbach"],
    "Ligue 1": ["Paris Saint-Germain", "Olympique de Marseille", "AS Monaco", "Olympique Lyonnais", "LOSC Lille", "OGC Nice", "RC Lens", "Stade Rennais"],
    "Autres clubs": ["Benfica", "FC Porto", "Sporting CP", "Ajax", "PSV Eindhoven", "Feyenoord", "Celtic", "Galatasaray", "Fenerbahçe", "Al Nassr", "Al Hilal", "Inter Miami", "TP Mazembe", "AS Vita Club", "Al Ahly", "Wydad Casablanca", "Raja Casablanca", "Zamalek"]
  };
  const view = document.getElementById("tnView");
  const adminBox = document.getElementById("tnAdmin");
  let state = { open: true, count: 0, taken: [], mine: null };
  let team = "";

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

  const WA = '<a class="sup-btn tn-wa" href="' + WHATSAPP + '" target="_blank" rel="noopener">Rejoindre le groupe WhatsApp</a>';

  function render() {
    const m = state.mine;
    if (m) {
      const st = {
        pending: ['⏳', 'Votre candidature a été envoyée', 'Merci de rester informé ici.', "tn-pending"],
        accepted: ['✅', 'Candidature acceptée !', 'Bienvenue dans le tournoi. Tes matchs apparaissent ci-dessous.', "tn-ok"],
        refused: ['❌', 'Candidature refusée', "Ta candidature n'a pas été retenue cette fois.", "tn-no"]
      }[m.status] || [];
      view.innerHTML = '<section class="tn-card ' + st[3] + '"><div class="tn-ico">' + st[0] + "</div><h2>" + st[1] + "</h2><p>" + st[2] + "</p>" +
        '<div class="tn-recap"><div><small>Nom</small><b>' + esc(m.nom) + "</b></div><div><small>Post-nom</small><b>" + esc(m.postnom) + "</b></div><div><small>Équipe</small><b>" + esc(m.team) + "</b></div></div>" +
        (m.status === "accepted" ? '<div class="tn-match"><small>⚽ Ton match</small><p>' + (m.match ? esc(m.match) : "Le programme de tes matchs sera publié ici très bientôt.") + "</p></div>" : "") +
        (m.status !== "refused" ? WA : "") + "</section>";
      return;
    }
    if (!state.open) { view.innerHTML = '<section class="tn-card"><div class="tn-ico">🔒</div><h2>Inscriptions fermées</h2><p>Reste connecté pour le prochain tournoi.</p>' + WA + "</section>"; return; }
    view.innerHTML = '<form class="tn-card" id="tnForm" autocomplete="off"><h2>Candidature</h2><p>Remplis le formulaire pour participer. <b>' + state.count + "</b> candidature(s) déjà envoyée(s).</p>" +
      '<label>Nom<input id="tnNom" maxlength="40" required placeholder="Ton nom"></label>' +
      '<label>Post-nom<input id="tnPost" maxlength="40" required placeholder="Ton post-nom"></label>' +
      '<div class="tn-lbl">Choisis ton équipe <span id="tnPick">' + (team ? "— " + esc(team) : "") + "</span></div>" +
      '<input id="tnSearch" class="tn-search" placeholder="🔍 Rechercher une équipe ou un pays">' +
      '<div class="tn-teams" id="tnTeams"></div><p class="ct-msg" id="tnMsg" hidden></p>' +
      '<button class="ct-btn" type="submit">Envoyer ma candidature</button></form>';
    drawTeams();
    document.getElementById("tnSearch").oninput = drawTeams;
    document.getElementById("tnForm").onsubmit = ev => {
      ev.preventDefault();
      const msg = document.getElementById("tnMsg");
      const send = async () => {
        try {
          const d = await api({ action: "apply", nom: document.getElementById("tnNom").value, postnom: document.getElementById("tnPost").value, team });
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
    Object.keys(TEAMS).forEach(g => {
      const items = TEAMS[g].filter(n => !q || n.toLowerCase().includes(q));
      if (!items.length) return;
      html += '<div class="tn-g">' + g + "</div>" + items.map(n => {
        const t = taken.includes(n.toLowerCase());
        return '<button type="button" class="tn-t' + (n === team ? " on" : "") + (t ? " off" : "") + '" data-n="' + esc(n) + '"' + (t ? " disabled" : "") + ">" + esc(n) + (t ? "<i>Prise</i>" : "") + "</button>";
      }).join("");
    });
    box.innerHTML = html || '<p class="tn-none">Aucune équipe trouvée.</p>';
    box.onclick = e => {
      const b = e.target.closest(".tn-t"); if (!b || b.disabled) return;
      team = b.dataset.n; document.getElementById("tnPick").textContent = "— " + team; drawTeams();
    };
  }

  // ---------- Administration ----------
  async function renderAdmin() {
    if (!isAdmin()) { adminBox.hidden = true; return; }
    adminBox.hidden = false;
    let d;
    try { d = await api({ action: "list" }, true); } catch (e) { adminBox.innerHTML = "<h2>⚙️ Candidatures</h2><p class='ct-msg'>" + esc(e.message) + "</p>"; return; }
    const lab = { pending: "En attente", accepted: "Admis", refused: "Refusé" };
    adminBox.innerHTML = "<h2>⚙️ Candidatures (" + d.list.length + ')</h2><button class="ct-btn ' + (d.open ? "alt" : "") + '" id="tnToggle">' + (d.open ? "Fermer les inscriptions" : "Rouvrir les inscriptions") + "</button>" +
      '<div class="tn-adm">' + (d.list.map(x =>
        '<div class="tn-row" data-e="' + esc(x.email) + '"><div class="tn-who"><b>' + esc(x.nom) + " " + esc(x.postnom) + '</b><span>' + esc(x.team) + " · " + esc(x.email) + '</span><em class="st-' + x.status + '">' + lab[x.status] + "</em></div>" +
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
  load();
})();
