// ADMIN : services et demandes des clients (utilise post, compressImage et setMessage de admin.js)
(function () {
  const form = document.getElementById("servForm"), msg = document.getElementById("servMsg");
  const list = document.getElementById("servList"), orders = document.getElementById("orderList");
  const api = body => post("/api/services", Object.assign({ idToken: (Auth.getUser() || {}).token }, body));

  function row(label, buttons) {
    const r = document.createElement("div"); r.className = "admin-row";
    const s = document.createElement("span"); s.textContent = label;
    const a = document.createElement("div");
    buttons.forEach(([text, fn]) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = text;
      b.addEventListener("click", async () => { try { await fn(); } catch (e) { alert(e.message); } });
      a.appendChild(b);
    });
    r.append(s, a); return r;
  }

  function edit(s) {
    form.reset();
    ["id", "name", "price", "currency", "payment", "minRam", "recRam", "minStorage", "minAndroid", "description"]
      .forEach(k => { form.elements[k].value = s[k] == null ? "" : s[k]; });
    form.scrollIntoView({ behavior: "smooth" });
  }

  async function load() {
    try {
      const d = await api({ action: "adminList" });
      list.innerHTML = ""; orders.innerHTML = "";
      d.services.forEach(s => list.appendChild(row(s.name + " · " + (s.price ? s.price + " " + s.currency : "Gratuit"), [
        ["Modifier", () => edit(s)],
        ["Supprimer", async () => { if (confirm("Supprimer ce service ?")) { await api({ action: "delete", id: s.id }); load(); } }]
      ])));
      d.orders.forEach(o => orders.appendChild(row(
        [o.serviceName, o.price ? o.price + " " + o.currency : "Gratuit", o.phone, o.email, o.model,
          o.ram + " Go RAM", o.storage + " Go libres", "Android " + o.android, o.ref && "Réf. " + o.ref, o.status].filter(Boolean).join(" · "), [
          ["Terminée", async () => { await api({ action: "done", id: o.id }); load(); }],
          ["Supprimer", async () => { if (confirm("Supprimer cette demande ?")) { await api({ action: "removeOrder", id: o.id }); load(); } }]
        ])));
      if (!d.orders.length) orders.textContent = "Aucune demande.";
    } catch (e) { list.textContent = e.message; }
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const service = Object.fromEntries(new FormData(form));
    delete service.photo;
    try {
      const file = form.elements.photo.files[0];
      if (file) {
        const dataUrl = await compressImage(file, { maxSide: 900, type: "image/jpeg" });
        service.image = (await post("/api/image", { idToken: Auth.getUser().token, dataUrl })).url;
      }
      await api({ action: "save", service });
      form.reset(); form.elements.id.value = "";
      setMessage(msg, "Service enregistré.", "ok");
      load();
    } catch (err) { setMessage(msg, err.message, "error"); }
  });

  const previous = window.loadAdminExtras;
  window.loadAdminExtras = function () { if (previous) previous(); load(); };
})();
