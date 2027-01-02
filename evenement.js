// ESPACE ÉVÉNEMENT : réservé aux participants admis (le serveur vérifie)
(function () {
  const view = document.getElementById("evView");
  const user = () => (window.Auth && Auth.getUser && Auth.getUser()) || null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  // Drapeaux (pays) et logos des clubs : adresses directes, rien à télécharger avant
  const logos = {};
  Object.entries({ "Côte d'Ivoire": "ci", "Sénégal": "sn", "Pays-Bas": "nl", "Angleterre": "gb-eng", "France": "fr", "RD Congo": "cd", "Maroc": "ma" })
    .forEach(([n, c]) => { logos[n] = "https://flagcdn.com/w80/" + c + ".png"; });
  Object.entries({ "Real Madrid": 86, "Barcelona": 83, "Arsenal": 359, "Borussia Dortmund": 124, "Manchester United": 360, "Manchester City": 382, "Internazionale": 110, "Feyenoord Rotterdam": 142, "Como": 2572 })
    .forEach(([n, id]) => { logos[n] = "https://a.espncdn.com/i/teamlogos/soccer/500/" + id + ".png"; });
  const logo = team => {
    const initials = () => el("b", "ev-ini", String(team).slice(0, 3).toUpperCase());
    if (!logos[team]) return initials();
    const i = el("img"); i.alt = team; i.src = logos[team];
    i.style.cssText = "width:42px;height:42px;object-fit:contain;display:block;margin:0 auto 6px";
    i.onerror = () => i.replaceWith(initials());
    return i;
  };
  const SCORE = /total (\d+)-(\d+)(?:, tab (\d+)-(\d+))?/;

  async function api(body) {
    if (user() && window.Account && Account.api) return Account.api("/api/tourney", body);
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

  function askScore(a, b) {
    const read = label => { const r = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(prompt(label) || ""); if (r) return [+r[1], +r[2]]; alert("Score non enregistré. Écris par exemple 2-1."); return null; };
    const x = read("ALLER : " + a + " - " + b + " (ex : 2-1)"); if (!x) return null;
    const y = read("RETOUR, dans le même ordre : " + a + " - " + b + " (ex : 0-3)"); if (!y) return null;
    const res = { goals: x.concat(y) };
    if (x[0] + y[0] === x[1] + y[1]) { res.tab = read("Égalité. Tirs au but : " + a + " - " + b + " (ex : 5-4)"); if (!res.tab) return null; }
    return res;
  }

  function mySpace(d, matches) {
    const box = el("section", "ev-card");
    const mine = matches.filter(m => m.a === d.me.id || m.b === d.me.id);
    let played = 0, gf = 0, ga = 0, out = false, champion = false;
    mine.forEach(m => {
      const r = SCORE.exec(m.score || ""); if (!r) return;
      const first = m.a === d.me.id, f = +r[first ? 1 : 2], c = +r[first ? 2 : 1];
      played += 2; gf += f; ga += c;
      const won = f !== c ? f > c : +r[first ? 3 : 4] > +r[first ? 4 : 3];
      if (!won) out = true; else if (m.phase === "Finale") champion = true;
    });
    const next = mine.find(m => !m.score);
    const opp = next && d.players.find(p => p.id === (next.a === d.me.id ? next.b : next.a));
    const line = t => box.appendChild(el("p", "", t));
    line(champion ? "🏆 Tu es champion !" : out ? "Tu es éliminé." : next ? "Prochain adversaire : " + (opp ? opp.name + " (" + opp.team + ")" : "à confirmer") + ", " + next.phase : mine.length ? "Qualifié ! Ton prochain adversaire arrive bientôt." : "Ton match n'est pas encore publié.");
    line("Matchs joués : " + played + ". Buts marqués : " + gf + ", encaissés : " + ga + ".");
    return box;
  }

  function rules() {
    const box = el("details", "ev-card");
    box.appendChild(el("summary", "", "📋 Règlement officiel"));
    ["Le jour du match, appuie sur « Enregistrer ma présence ».",
      "Match aller : prolongations et tirs au but désactivés. Match retour : activés.",
      "Après les deux matchs, enregistre les scores. Ton adversaire les confirme.",
      "Adversaire absent dans les 3 heures : signale-le. L'organisation peut te déclarer vainqueur, donner un forfait ou remplacer le joueur.",
      "Mauvaise connexion : signale-la pour demander un délai supplémentaire.",
      "Sans aucun score ni signalement après le délai, le score est tiré au hasard.",
      "Toute fraude peut entraîner des sanctions ou une disqualification."].forEach(t => box.appendChild(el("p", "", t)));
    return box;
  }

  function matchCard(m, d) {
    const who = id => d.players.find(p => p.id === id) || { name: "Joueur retiré", team: "" };
    const mine = d.me && (m.a === d.me.id || m.b === d.me.id);
    const c = el("article", "ev-card ev-match" + (mine ? " ev-mine" : ""));
    const when = m.date ? new Date(m.date).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "Date à confirmer";
    const side = id => { const s = el("div"); s.append(logo(who(id).team), el("b", "", who(id).name), el("span", "", who(id).team)); return s; };
    const vs = el("div", "ev-vs");
    vs.append(side(m.a), el("strong", "", m.score || "VS"), side(m.b));
    c.append(el("small", "", m.phase + " (aller-retour), " + when), vs);
    const joined = id => d.confirmed.includes(m.id + ":" + id);
    if (!m.score) {
      c.appendChild(el("p", "", [m.a, m.b].map(id => who(id).name + " : " + (joined(id) ? "confirmé" : "pas encore confirmé")).join(" | ")));
      if (mine && !joined(d.me.id)) c.appendChild(button("Enregistrer ma présence", e => { e.target.disabled = true; act({ action: "join", id: m.id }); }));
      else if (mine || d.admin) {
        const t = el("strong", "ev-count");
        t.dataset.start = Date.parse(m.date); t.dataset.end = m.end;
        c.appendChild(t);
      }
    }
    const name = id => who(id).name;
    const note = text => c.appendChild(el("p", "", text));
    if (!m.score) {
      if (m.absent) note("⚠️ " + name(m.absent) + " signale que son adversaire ne se présente pas. En attente de l'organisation.");
      if (m.net) note("📶 " + name(m.net) + " signale un problème de connexion. En attente de l'organisation.");
      if (m.prop) note("Score envoyé par " + name(m.prop.by) + " : " + m.prop.score + (m.prop.contested ? " (contesté, l'organisation vérifie)" : " (à confirmer par l'adversaire)"));
      if (mine && Date.now() >= Date.parse(m.date)) {
        if (!m.prop || m.prop.by === d.me.id) c.appendChild(button("Enregistrer le score", () => { const r = askScore(who(m.a).name, who(m.b).name); if (r) act(Object.assign({ action: "propose", id: m.id }, r)); }));
        else c.append(
          button("Confirmer le score", () => { if (confirm("Confirmer : " + m.prop.score + " ?")) act({ action: "agree", id: m.id }); }),
          button("Contester", () => act({ action: "contest", id: m.id })));
        c.append(
          button("Adversaire ne se présente pas", () => { if (confirm("Signaler l'absence de ton adversaire ?")) act({ action: "report", id: m.id, type: "absent" }); }),
          button("Problème de connexion", () => { if (confirm("Signaler un problème de connexion ?")) act({ action: "report", id: m.id, type: "net" }); }));
      }
    }
    const forfeit = (id, text) => button("Forfait : " + name(id) + " gagne", () => { if (confirm("Donner la victoire à " + name(id) + " par forfait ?")) act({ action: "calScore", id: m.id, score: text }); });
    if (d.admin && !m.score) c.append(
      forfeit(m.a, "Aller 3-0, retour 3-0 (total 6-0)"), forfeit(m.b, "Aller 0-3, retour 0-3 (total 0-6)"),
      button("Ajouter 1 h", () => act({ action: "calExtra", id: m.id })));
    if (d.admin) c.append(
      button("Score", () => {
        const r = askScore(who(m.a).name, who(m.b).name); if (!r) return;
        const v = r.goals, x = v[0] + v[2], y = v[1] + v[3];
        act({ action: "calScore", id: m.id, score: "Aller " + v[0] + "-" + v[1] + ", retour " + v[2] + "-" + v[3] + " (total " + x + "-" + y + (r.tab ? ", tab " + r.tab.join("-") : "") + ")" });
      }),
      button("Date et heure", () => { const v = prompt("Heure de Kinshasa (ex : 2027-01-05 18:00)", m.date.slice(0, 16).replace("T", " ")); if (v) act({ action: "calDate", id: m.id, date: v.trim() }); }),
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

  function stats(d, matches) {
    const rows = {};
    d.players.forEach(p => { rows[p.id] = { p, played: 0, gf: 0, ga: 0 }; });
    let played = 0, goals = 0;
    const qualified = [];
    matches.forEach(m => {
      const r = SCORE.exec(m.score || "");
      if (!r || !rows[m.a] || !rows[m.b]) return;
      const a = +r[1], b = +r[2];
      played++; goals += a + b;
      [[m.a, a, b], [m.b, b, a]].forEach(([id, f, c]) => { rows[id].played += 2; rows[id].gf += f; rows[id].ga += c; });
      const first = a !== b ? a > b : +r[3] > +r[4];
      qualified.push(rows[first ? m.a : m.b].p);
    });
    const box = el("section", "ev-card");
    const line = text => box.appendChild(el("p", "", text));
    line("Duels terminés : " + played + " sur " + matches.length + ". Buts marqués : " + goals + (played ? " (" + (goals / (2 * played)).toFixed(1).replace(".", ",") + " par match)." : "."));
    const ranked = Object.values(rows).filter(x => x.played).sort((x, y) => (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
    if (ranked.length) {
      const attack = ranked.slice().sort((x, y) => y.gf - x.gf)[0], defence = ranked.slice().sort((x, y) => x.ga - y.ga)[0];
      line("Meilleure attaque : " + attack.p.name + " (" + attack.gf + " buts)");
      line("Meilleure défense : " + defence.p.name + " (" + defence.ga + " encaissés)");
      ranked.forEach((x, i) => line((i + 1) + ". " + x.p.name + " : " + x.gf + " marqués, " + x.ga + " encaissés"));
      line("Vainqueurs des duels : " + qualified.map(p => p.name).join(", "));
    } else line("Le classement apparaîtra après les premiers résultats.");
    return box;
  }

  function share(d, matches) {
    const name = id => { const p = d.players.find(x => x.id === id); return p ? p.name + " (" + p.team + ")" : "?"; };
    const text = "ESFL Coupe, calendrier\n" + matches.map(m => new Date(m.date).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " : " + name(m.a) + " vs " + name(m.b) + (m.score ? " | " + m.score : "")).join("\n") + "\n" + location.href;
    const a = el("a", "ev-wa", "Partager le calendrier sur WhatsApp");
    a.href = "https://wa.me/?text=" + encodeURIComponent(text); a.target = "_blank"; a.rel = "noopener";
    return a;
  }

  async function load() {
    let d;
    try { d = await api({ action: "event" }); } catch (e) { return gate("Impossible de charger", e.message, "Réessayer", load); }
    const parts = [];
    if (d.me) parts.push(profile(d.me), mySpace(d, d.matches.slice().sort((x, y) => x.date.localeCompare(y.date))));
    parts.push(rules());
    if (!user()) parts.push(button("Participant ? Se connecter", () => Auth.openLogin()));
    if (d.whatsapp) {
      const wa = el("a", "ev-wa", "Groupe WhatsApp du tournoi");
      wa.href = d.whatsapp; wa.target = "_blank"; wa.rel = "noopener";
      parts.push(wa);
    }
    const all = d.matches.slice().sort((x, y) => x.date.localeCompare(y.date));
    if (d.me) {
      parts.push(el("h2", "", "Mes matchs"));
      all.filter(m => m.a === d.me.id || m.b === d.me.id).forEach(m => parts.push(matchCard(m, d)));
    }
    parts.push(el("h2", "", "Calendrier"));
    if (!all.length) parts.push(el("p", "", "Le calendrier n'est pas encore publié."));
    let day = "";
    all.forEach(m => {
      const label = new Date(m.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
      if (label !== day) parts.push(el("h3", "", (day = label)));
      parts.push(matchCard(m, d));
    });
    const later = [["Quart de finale, match 1", "mercredi 6 janvier à 14:00 : vainqueurs des 8es 1 et 2"], ["Quart de finale, match 2", "mercredi 6 janvier à 18:00 : vainqueurs des 8es 3 et 4"],
      ["Quart de finale, match 3", "jeudi 7 janvier à 14:00 : vainqueurs des 8es 5 et 6"], ["Quart de finale, match 4", "jeudi 7 janvier à 18:00 : vainqueurs des 8es 7 et 8"],
      ["Demi-finale 1", "vendredi 8 janvier à 14:00 : vainqueurs des quarts 1 et 2"], ["Demi-finale 2", "vendredi 8 janvier à 18:00 : vainqueurs des quarts 3 et 4"],
      ["Finale", "samedi 9 janvier à 18:00"]].filter(x => !all.some(m => m.phase === x[0]));
    if (later.length) {
      const box = el("section", "ev-card");
      later.forEach(x => box.appendChild(el("p", "", x[0] + ", " + x[1])));
      parts.push(el("h2", "", "Jusqu'à la finale"), box);
    }
    if (all.length) parts.push(share(d, all), el("h2", "", "Statistiques"), stats(d, all));
    parts.push(el("h2", "", "Participants (" + d.players.length + ")"));
    const people = el("section", "ev-card");
    d.players.forEach(p => people.appendChild(el("p", "", p.name + ", " + p.team)));
    parts.push(people);
    if (d.admin) parts.push(el("h2", "", "Ajouter un match"), adminForm(d));
    view.replaceChildren(...parts);
    tick();
  }

  const expired = new Set();
  function tick() {
    view.querySelectorAll(".ev-count").forEach(t => {
      const now = Date.now(), before = now < t.dataset.start;
      const left = Math.max(0, (before ? t.dataset.start : t.dataset.end) - now);
      const h = Math.floor(left / 3600000), m = Math.floor(left / 60000) % 60, s = Math.floor(left / 1000) % 60;
      t.textContent = (before ? "Début dans " : "Temps restant pour jouer : ") + h + " h " + m + " min " + s + " s";
      if (!left && !expired.has(t.dataset.end)) { expired.add(t.dataset.end); load(); }
    });
  }
  setInterval(tick, 1000);

  // Rafraîchit pour voir les scores et signalements de l'adversaire
  setInterval(() => { if (user() && document.visibilityState === "visible" && !view.querySelector("form :focus")) load(); }, 60000);
  window.addEventListener("auth-changed", load);
  window.addEventListener("load", load);
})();
