// PAGE SERVICES : liste, questions de compatibilité, puis paiement
(function () {
  const $ = id => document.getElementById(id);
  const card = $("orderCard"), form = $("orderForm"), pay = $("payForm"), msg = $("orderMsg");
  let selected = null, orderId = "";

  const say = (text, type) => { msg.textContent = text; msg.className = "auth-msg " + type; msg.hidden = !text; };
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text || ""; if (cls) e.className = cls; return e; };
  const call = async body => {
    if (body.action !== "list") return Account.api("/api/services", body);
    const r = await fetch("/api/services", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Erreur du serveur.");
    return d;
  };

  function choose(s) {
    selected = s;
    $("orderTitle").textContent = s.name;
    form.reset(); form.hidden = false; pay.hidden = true; card.hidden = false;
    say("", "");
    card.scrollIntoView({ behavior: "smooth" });
  }

  call({ action: "list" }).then(items => {
    const grid = $("servGrid");
    grid.textContent = items.length ? "" : "Aucun service pour le moment.";
    items.forEach(s => {
      const box = el("article", "", "admin-card");
      if (s.image) { const img = el("img"); img.src = s.image; img.alt = s.name; box.appendChild(img); }
      const need = [s.minRam && s.minRam + " Go de RAM", s.minStorage && s.minStorage + " Go libres", s.minAndroid && "Android " + s.minAndroid + "+"].filter(Boolean).join(", ");
      const b = el("button", "Choisir ce service", "btn-secondary");
      b.type = "button";
      b.addEventListener("click", () => Auth.requireLogin(() => choose(s)));
      box.append(el("h3", s.name), el("p", s.description), el("small", need ? "Il faut : " + need : ""),
        el("span", s.price ? s.price + " " + s.currency : "Gratuit", "serv-price"), b);
      grid.appendChild(box);
    });
  }).catch(e => { $("servGrid").textContent = e.message; });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    try {
      const r = await call(Object.assign({ action: "order", serviceId: selected.id }, Object.fromEntries(new FormData(form))));
      orderId = r.orderId;
      form.hidden = true;
      if (r.price) {
        $("payInfo").textContent = "Ton téléphone convient. " + r.warning + " Paie " + r.price + " " + r.currency + " : " + r.payment;
        pay.reset(); pay.hidden = false; say("", "");
      } else say("Demande envoyée. " + r.warning + " L'équipe te contactera sur WhatsApp.", "ok");
    } catch (err) { say(err.message, "error"); }
  });

  pay.addEventListener("submit", async e => {
    e.preventDefault();
    try {
      await call({ action: "pay", orderId, ref: new FormData(pay).get("ref") });
      pay.hidden = true;
      say("Reçu. L'équipe vérifie ton paiement et te contacte sur WhatsApp.", "ok");
    } catch (err) { say(err.message, "error"); }
  });
})();
