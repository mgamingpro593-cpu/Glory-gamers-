// ESPACE ÉVÉNEMENT : réservé aux participants admis (le serveur vérifie)
(function () {
  const view = document.getElementById("evView");
  const user = () => (window.Auth && Auth.getUser && Auth.getUser()) || null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  const DRAW = [["Borussia Dortmund", "Pays-Bas"], ["Barcelona", "Manchester United"], ["Maroc", "Côte d'Ivoire"], ["Sénégal", "Real Madrid"], ["Como", "Bayern Munich"], ["Angleterre", "Internazionale"], ["Feyenoord Rotterdam", "RD Congo"], ["France", "Manchester City"]];
  // Drapeaux (pays) et logos des clubs (ESPN, comme la page du tournoi)
  const logos = {};
  Object.entries({ "Côte d'Ivoire": "ci", "Sénégal": "sn", "Pays-Bas": "nl", "Angleterre": "gb-eng", "France": "fr", "RD Congo": "cd", "Maroc": "ma" })
    .forEach(([n, c]) => { logos[n] = "https://flagcdn.com/w80/" + c + ".png"; });
  const paint = () => view.querySelectorAll("img[data-team]").forEach(i => { const src = logos[i.dataset.team]; if (src) { i.src = src; i.hidden = false; } });
  const logo = team => { const i = el("img"); i.dataset.team = team; i.alt = ""; i.hidden = true; i.style.cssText = "width:42px;height:42px;object-fit:contain;display:block;margin:0 auto 6px"; return i; };
  ["eng.1", "esp.1", "ita.1", "ger.1", "ned.1"].forEach(async code => {
    try {
      const d = await (await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/" + code + "/teams")).json();
      d.sports[0].leagues[0].teams.forEach(x => { const l = (x.team.logos || [])[0]; if (l) logos[x.team.displayName] = l.href; });
      paint();
    } catch (e) {}
  });

  async function loadDraw(d) {
    const find = team => d.players.find(p => p.team === team);
    const missing = DRAW.flat().filter(t => !find(t));
    if (missing.length) return alert("Admets d'abord les joueurs de ces équipes : " + missing.join(", "));
    try {
      for (let i = 0; i < DRAW.length; i++)
        await api({ action: "calAdd", phase: "8e de finale, match " + (i + 1), a: find(DRAW[i][0]).id, b: find(DRAW[i][1]).id, date: "" });
    } catch (e) { alert(e.message); }
    await load();
  }

  async function api(body) {
    if (window.Account && Account.api) return Account.api("/api/tourney", body);
    const r = await fetch("/api/tourney", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ idToken: (user() || {}).token }, body)) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Erreur du serveur.");
    return d;
  }
  const act = async body => { try { await api(body); await load(); } catch (e) { alert(e.message); } };
  const button = (label, fn) => { const b = el("button", "", label); b.type = "button"; b.onclick = fn; return b; };

  function gate(title, text, label, fn) {
    const c = el("section", "ev-card");
    c.append(el("h1", "", title), el("p", "", text));
    if (label) c.appendChild(button(label, fn));
    view.replaceChildren(c);
  }

  function profile(me) {
    const c = el("section", "ev-card ev-profile");
    const face = el("label", "ev-face", me.photo ? "" : me.nom.charAt(0).toUpperCase());
    face.title = "Changer ma photo";
    if (me.photo) { const img = el("img"); img.src = me.photo; img.alt = "Ma photo"; face.appendChild(img); }
    const input = el("input");
    input.type = "file"; input.accept = "image/*"; input.setAttribute("aria-label", "Changer ma photo");
    input.onchange = () => {
      const file = input.files[0]; if (!file) return;
      const img = new Image();
      img.onload = () => {
        const size = Math.min(img.width, img.height), cv = document.createElement("canvas");
        cv.width = cv.height = 400;
        cv.getContext("2d").drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 400, 400);
        act({ action: "photo", photo: cv.toDataURL("image/jpeg", 0.8) });
      };
      img.onerror = () => alert("Image illisible.");
      img.src = URL.createObjectURL(file);
    };
    face.appendChild(input);
    const txt = el("div");
    txt.append(el("h1", "", me.nom + " " + me.postnom), el("p", "", me.team), el("p", "", "Participant ESFL Coupe"));
    const club = logo(me.team); club.style.margin = "0 0 0 auto";
    c.append(face, txt, club);
    return c;
  }

  function matchCard(m, d) {
    const who = id => d.players.find(p => p.id === id) || { name: "Joueur retiré", team: "" };
    const mine = d.me && (m.a === d.me.id || m.b === d.me.id);
    const c = el("article", "ev-card ev-match" + (mine ? " ev-mine" : ""));
    const when = m.date ? new Date(m.date).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "Date à confirmer";
    const side = id => { const s = el("div"); s.append(logo(who(id).team), el("b", "", who(id).name), el("span", "", who(id).team)); return s; };
    const vs = el("div", "ev-vs");
    vs.append(side(m.a), el("strong", "", m.score || "VS"), side(m.b));
    c.append(el("small", "", m.phase + ", " + when), vs);
    if (d.admin) c.append(
      button("Score", () => { const s = prompt("Score (ex : 2 - 1)", m.score); if (s !== null) act({ action: "calScore", id: m.id, score: s }); }),
      button("Supprimer", () => { if (confirm("Supprimer ce match ?")) act({ action: "calDel", id: m.id }); }));
    return c;
  }

  function adminForm(d) {
    const f = el("form", "ev-card");
    const field = (tag, label) => { const i = el(tag); i.setAttribute("aria-label", label); i.required = true; f.appendChild(i); return i; };
    const phase = field("input", "Phase"); phase.placeholder = "Phase (ex : 8e de finale, Groupe A)";
    const [a, b] = ["Joueur 1", "Joueur 2"].map(label => {
      const s = field("select", label);
      s.add(new Option(label, ""));
      d.players.forEach(p => s.add(new Option(p.name + " (" + p.team + ")", p.id)));
      return s;
    });
    const date = field("input", "Date et heure"); date.type = "datetime-local"; date.required = false;
    const send = el("button", "", "Ajouter le match"); f.appendChild(send);
    f.onsubmit = e => { e.preventDefault(); act({ action: "calAdd", phase: phase.value, a: a.value, b: b.value, date: date.value }); };
    return f;
  }

  async function load() {
    if (!user()) return gate("Espace événement", "Connecte-toi avec le compte utilisé pour ton inscription.", "Se connecter", () => Auth.openLogin());
    let d;
    try { d = await api({ action: "event" }); } catch (e) { return gate("Impossible de charger", e.message, "Réessayer", load); }
    if (!d.access) return gate("Réservé aux participants",
      d.status === "pending" ? "Ta candidature attend encore la validation de l'organisateur." : "Ce compte n'est pas inscrit au tournoi.",
      "Voir le tournoi", () => { location.href = "tournoi.html"; });

    const parts = [];
    if (d.me) parts.push(profile(d.me));
    const wa = el("a", "ev-wa", "Groupe WhatsApp du tournoi");
    wa.href = d.whatsapp; wa.target = "_blank"; wa.rel = "noopener";
    parts.push(wa);
    const list = (title, matches, empty) => {
      parts.push(el("h2", "", title));
      if (!matches.length) parts.push(el("p", "", empty));
      matches.forEach(m => parts.push(matchCard(m, d)));
    };
    const all = d.matches.slice().sort((x, y) => (x.date || "9").localeCompare(y.date || "9"));
    if (d.me) list("Mes matchs", all.filter(m => m.a === d.me.id || m.b === d.me.id), "Tes matchs apparaîtront ici dès que le calendrier sera publié.");
    if (d.admin && !d.matches.length) parts.push(button("Publier le tirage au sort", e => { e.target.disabled = true; loadDraw(d); }));
    list("Calendrier", all, "Le calendrier n'est pas encore publié.");
    parts.push(el("h2", "", "Participants (" + d.players.length + ")"));
    const people = el("section", "ev-card");
    d.players.forEach(p => people.appendChild(el("p", "", p.name + ", " + p.team)));
    parts.push(people);
    if (d.admin) parts.push(el("h2", "", "Ajouter un match"), adminForm(d));
    view.replaceChildren(...parts);
    paint();
  }

  window.addEventListener("auth-changed", load);
  window.addEventListener("load", load);
})();
