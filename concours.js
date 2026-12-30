(function () {
  const ADMINS = ["glorylvz985@gmail.com", "sanzaeddy04@gmail.com"];
  const view = document.getElementById("ctView");
  const adminBox = document.getElementById("ctAdmin");
  let state = { contest: null, count: 0, joined: false };
  let tick = null;

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const user = () => (window.Auth && Auth.getUser && Auth.getUser()) || null;
  const isAdmin = () => { const u = user(); return !!(u && u.email && ADMINS.includes(String(u.email).toLowerCase())); };

  async function api(body) {
    const u = user();
    if (window.Account && Account.api) return Account.api("/api/contest", body);
    const r = await fetch("/api/contest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ idToken: u && u.token }, body)) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Erreur");
    return d;
  }
  async function adminApi(body) {
    const u = user();
    const r = await fetch("/api/contest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ idToken: u && u.token }, body)) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || "Erreur");
    return d;
  }

  function left(ms) {
    if (ms <= 0) return "Terminé";
    const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60;
    return (d ? d + "j " : "") + String(h).padStart(2, "0") + "h " + String(m).padStart(2, "0") + "m " + String(s).padStart(2, "0") + "s";
  }

  function render() {
    clearInterval(tick);
    const c = state.contest;
    if (!c) {
      view.innerHTML = '<div class="ct-empty"><div class="ct-gift">🎁</div><h2>Prochain concours bientôt !</h2><p>Un nouveau concours arrive très vite. Active les notifications pour être prévenu dès son lancement.</p><a class="sup-btn" href="index.html#games">Voir les jeux</a></div>';
      return;
    }
    const ended = !!c.winner || (c.endsAt && c.endsAt < Date.now());
    const img = c.image ? '<img src="' + esc(c.image) + '" alt="">' : '<span class="ct-ph">🏆</span>';
    let action;
    if (c.winner) action = '<div class="ct-win">🎉 Gagnant : <strong>' + esc(c.winner.name) + "</strong></div>";
    else if (ended) action = '<button class="ct-btn" disabled>Concours terminé</button>';
    else if (state.joined) action = '<button class="ct-btn ok" disabled>✅ Tu participes !</button>';
    else action = '<button class="ct-btn" id="ctJoin">Participer au concours</button>';
    view.innerHTML =
      '<article class="ct-card"><div class="ct-pic">' + img + '<span class="hm-pill">🏆 CONCOURS</span></div>' +
      '<div class="ct-body"><h2>' + esc(c.title) + "</h2>" +
      (c.prize ? '<div class="ct-prize">🎁 <span>' + esc(c.prize) + "</span></div>" : "") +
      '<div class="ct-stats"><div><b>' + state.count + "</b><small>participants</small></div>" +
      (c.endsAt ? '<div><b id="ctLeft">' + left(c.endsAt - Date.now()) + "</b><small>temps restant</small></div>" : "") + "</div>" +
      (c.description ? "<p>" + esc(c.description) + "</p>" : "") +
      action + '<p class="ct-msg" id="ctMsg" hidden></p>' +
      (c.rules ? '<details class="ct-rules"><summary>Règlement</summary><p>' + esc(c.rules) + "</p></details>" : "") +
      "</div></article>";
    const el = document.getElementById("ctLeft");
    if (el && c.endsAt && !c.winner) tick = setInterval(() => { el.textContent = left(c.endsAt - Date.now()); if (c.endsAt < Date.now()) { clearInterval(tick); load(); } }, 1000);
    const j = document.getElementById("ctJoin");
    if (j) j.onclick = () => {
      const go = async () => {
        j.disabled = true;
        try { const d = await api({ action: "join" }); state = d; render(); }
        catch (e) { j.disabled = false; const m = document.getElementById("ctMsg"); m.textContent = e.message; m.hidden = false; }
      };
      if (window.Auth && Auth.requireLogin) Auth.requireLogin(go); else go();
    };
  }

  async function load() {
    try { state = await api({ action: "get" }); } catch (e) { state = { contest: null, count: 0, joined: false }; }
    render();
    renderAdmin();
  }

  // ---------- Administration ----------
  function compress(file, maxSide) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, maxSide / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        const x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(img, 0, 0, cv.width, cv.height);
        let q = 0.85, d = cv.toDataURL("image/jpeg", q);
        while (d.length > 380000 && q > 0.4) { q -= 0.1; d = cv.toDataURL("image/jpeg", q); }
        d.length > 500000 ? reject(new Error("Image trop lourde.")) : resolve(d);
      };
      img.onerror = () => reject(new Error("Image illisible."));
      img.src = URL.createObjectURL(file);
    });
  }
  const toLocal = ms => { if (!ms) return ""; const d = new Date(ms - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };

  function renderAdmin() {
    if (!isAdmin()) { adminBox.hidden = true; return; }
    const c = state.contest || {};
    adminBox.hidden = false;
    adminBox.innerHTML =
      "<h2>⚙️ Gérer le concours</h2>" +
      '<label>Titre<input id="caTitle" maxlength="90" value="' + esc(c.title || "") + '" placeholder="Ex : Gagne un téléphone"></label>' +
      '<label>Lot à gagner<input id="caPrize" maxlength="120" value="' + esc(c.prize || "") + '" placeholder="Ex : Samsung Galaxy A15"></label>' +
      '<label>Description<textarea id="caDesc" rows="3" maxlength="700">' + esc(c.description || "") + "</textarea></label>" +
      '<label>Règlement<textarea id="caRules" rows="3" maxlength="700" placeholder="Ex : 1 participation par compte…">' + esc(c.rules || "") + "</textarea></label>" +
      '<label>Date de fin<input id="caEnd" type="datetime-local" value="' + toLocal(c.endsAt) + '"></label>' +
      '<label>Photo du lot<input id="caImg" type="file" accept="image/*"></label>' +
      '<p class="ct-msg" id="caMsg" hidden></p>' +
      '<div class="ct-arow"><button id="caSave" class="ct-btn">' + (c.id ? "Enregistrer" : "Lancer le concours") + "</button>" +
      (c.id ? '<button id="caDraw" class="ct-btn alt">🎲 Tirer au sort</button><button id="caClear" class="ct-btn danger">Supprimer</button>' : "") + "</div>" +
      (c.id ? '<div id="caList" class="ct-list"></div>' : "");
    const msg = (t, ok) => { const m = document.getElementById("caMsg"); m.textContent = t; m.className = "ct-msg" + (ok ? " good" : ""); m.hidden = false; };
    let image = c.image || "";
    document.getElementById("caImg").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { msg("Envoi de l'image…", true); image = (await (async () => { const u = user(); const r = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: u.token, dataUrl: await compress(f, 1100) }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); return d.url; })()); msg("Image prête ✔", true); }
      catch (err) { msg(err.message); }
    };
    document.getElementById("caSave").onclick = async () => {
      try {
        const end = document.getElementById("caEnd").value;
        await adminApi({ action: "save", id: c.id, title: document.getElementById("caTitle").value, prize: document.getElementById("caPrize").value,
          description: document.getElementById("caDesc").value, rules: document.getElementById("caRules").value, image, endsAt: end ? new Date(end).getTime() : 0 });
        await load();
      } catch (err) { msg(err.message); }
    };
    const draw = document.getElementById("caDraw");
    if (draw) draw.onclick = async () => { if (!confirm("Tirer au sort le gagnant maintenant ?")) return; try { await adminApi({ action: "draw" }); await load(); } catch (err) { msg(err.message); } };
    const clr = document.getElementById("caClear");
    if (clr) clr.onclick = async () => { if (!confirm("Supprimer ce concours et ses participants ?")) return; try { await adminApi({ action: "clear" }); await load(); } catch (err) { msg(err.message); } };
    if (c.id) adminApi({ action: "entries" }).then(d => {
      const box = document.getElementById("caList"); if (!box) return;
      box.innerHTML = "<h3>Participants (" + d.entries.length + ")</h3>" + (d.winner ? '<p class="ct-win">🏆 Gagnant : ' + esc(d.winner.name) + " — " + esc(d.winner.email) + "</p>" : "") +
        d.entries.map(e => "<div><b>" + esc(e.name) + "</b><span>" + esc(e.email) + "</span></div>").join("");
    }).catch(() => {});
  }

  window.addEventListener("auth-changed", load);
  let last = "";
  setInterval(() => { const e = (user() || {}).email || ""; if (e !== last) { last = e; load(); } }, 1500);
  load();
})();
