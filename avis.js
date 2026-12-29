// FICHE D'UN JEU : avis des joueurs et comptage des téléchargements
(function () {
  const gameId = new URLSearchParams(location.search).get("id");
  const page = document.getElementById("gameDetail");
  if (!gameId || !page) return;
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const api = body => Account.api("/api/avis", Object.assign({ gameId }, body));

  // Un téléchargement compte une seule fois par joueur connecté
  page.addEventListener("click", e => {
    const b = e.target.closest(".detail-download");
    if (b && b.dataset.url !== "" && window.Auth && Auth.getUser()) api({ action: "dl" }).catch(() => {});
  }, true);

  const block = el("section", "", "detail-block");
  const form = el("form", "", "admin-form");
  const note = el("select");
  [5, 4, 3, 2, 1].forEach(n => note.add(new Option("★".repeat(n), n)));
  const text = el("textarea", "", "full");
  text.maxLength = 500;
  text.placeholder = "Ton commentaire…";
  const send = el("button", "Publier mon avis", "detail-download full");
  send.type = "submit";
  const list = el("div");
  form.append(note, text, send);
  block.append(el("h2", "Avis des joueurs"), form, list);
  page.after(block);
  block.style.cssText = "max-width:900px;margin:0 auto 30px;padding:0 16px";

  async function load() {
    const rows = await api({ action: "list" });
    list.textContent = rows.length ? "" : "Aucun avis pour le moment.";
    const user = window.Auth && Auth.getUser();
    const admin = user && user.email.toLowerCase() === "glorylvz985@gmail.com";
    rows.forEach(r => {
      const row = el("div", "", "admin-row");
      row.appendChild(el("span", r.name + " " + "★".repeat(r.note) + (r.text ? " : " + r.text : "")));
      if (admin) {
        const del = el("button", "Supprimer");
        del.type = "button";
        del.addEventListener("click", async () => { if (confirm("Supprimer cet avis ?")) { await api({ action: "remove", uid: r.uid }); load(); } });
        row.appendChild(del);
      }
      list.appendChild(row);
    });
  }

  form.addEventListener("submit", e => {
    e.preventDefault();
    Auth.requireLogin(async () => {
      try { await api({ action: "post", note: note.value, text: text.value }); text.value = ""; load(); }
      catch (err) { alert(err.message); }
    });
  });

  window.addEventListener("load", () => load().catch(() => {}));
})();
