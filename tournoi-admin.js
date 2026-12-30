// CANDIDATURES DU TOURNOI dans l'espace admin (chargé après admin.js)
(function () {
  const info = document.getElementById("tnaInfo");
  const box = document.getElementById("tnaList");
  const toggle = document.getElementById("tnaToggle");
  const LABELS = { pending: "En attente", accepted: "Admis", refused: "Refusé" };
  let open = true;

  const call = body => {
    const u = window.Auth && Auth.getUser();
    return post("/api/tourney", Object.assign({ idToken: u && u.token }, body));
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  const button = (label, cls, action) => {
    const b = el("button", cls, label);
    b.type = "button";
    b.onclick = async () => {
      try { await action(b); } catch (e) { alert(e.message); }
    };
    return b;
  };

  async function load() {
    if (document.getElementById("adminPanel").hidden) return;
    let d;
    try { d = await call({ action: "list" }); } catch (e) { info.textContent = e.message; return; }
    open = d.open;
    info.textContent = d.list.length + " candidature(s), " + d.list.filter(x => x.status === "pending").length + " en attente.";
    toggle.hidden = false;
    toggle.textContent = open ? "Fermer les inscriptions" : "Rouvrir les inscriptions";
    box.innerHTML = "";
    d.list.forEach(x => {
      const row = el("div", "tn-row");
      const who = el("div", "tn-who");
      if (x.photo) {
        const img = el("img", "tn-face");
        img.src = x.photo;
        img.alt = "";
        who.appendChild(img);
      }
      who.append(el("b", "", x.nom + " " + x.postnom), el("span", "", x.team + " · " + x.email), el("em", "st-" + x.status, LABELS[x.status]));
      const set = status => async () => { await call({ action: "status", email: x.email, status }); await load(); };
      const btns = el("div", "tn-btns");
      btns.append(
        button("Admettre", "", set("accepted")),
        button("Refuser", "no", set("refused")),
        button("Attente", "gr", set("pending")),
        button("Supprimer", "gr", async () => {
          if (!confirm("Supprimer cette candidature ?")) return;
          await call({ action: "remove", email: x.email });
          await load();
        })
      );
      const match = el("input", "tn-mi");
      match.placeholder = "Match (ex : 8e de finale contre Karim, 20 janv. à 18h)";
      match.value = x.match || "";
      const save = button("Enregistrer le match", "tn-ms", async b => {
        await call({ action: "setmatch", email: x.email, match: match.value });
        b.textContent = "Enregistré ✔";
      });
      row.append(who, btns, match, save);
      box.appendChild(row);
    });
  }

  toggle.onclick = async () => {
    try { await call({ action: "open", open: !open }); await load(); } catch (e) { alert(e.message); }
  };
  document.getElementById("tnaRefresh").onclick = load;
  window.addEventListener("auth-changed", load);
  window.addEventListener("load", load);
})();
