// ACCUEIL : tous les jeux (disponibles et à venir) avec leurs vrais chiffres
(async function () {
  const root = document.querySelector("#welcome .hm");
  if (!root) return;
  const style = document.createElement("style");
  style.textContent = ".ha h2{margin:24px 0 12px}.ha-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}" +
    ".ha a{display:block;color:inherit;text-decoration:none;background:var(--surface);border-radius:16px;overflow:hidden}" +
    ".ha img{width:100%;aspect-ratio:1;object-fit:contain;display:block}.ha div div{padding:10px}.ha small{display:block;color:var(--muted)}";
  document.head.appendChild(style);

  const games = await loadAllGames();
  let stats = {};
  try {
    const r = await fetch("/api/avis", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"action":"stats"}' });
    if (r.ok) stats = await r.json();
  } catch (e) {}

  function section(title, list) {
    if (!list.length) return;
    const box = document.createElement("div");
    box.className = "ha";
    const h = document.createElement("h2");
    h.textContent = title;
    const grid = document.createElement("div");
    grid.className = "ha-grid";
    list.forEach(g => {
      const a = document.createElement("a");
      a.href = "game.html?id=" + encodeURIComponent(g.id);
      const img = document.createElement("img");
      img.src = g.logo || g.cover || "";
      img.alt = "";
      img.loading = "lazy";
      const info = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = g.name;
      const s = stats[g.id] || {};
      const line = document.createElement("small");
      line.textContent = g.soon ? "Bientôt disponible" : [s.dl && "⬇ " + s.dl, s.n && "★ " + s.avg.toFixed(1).replace(".", ",") + " (" + s.n + " avis)"].filter(Boolean).join("  ") || "Nouveau";
      info.append(name, line);
      a.append(img, info);
      grid.appendChild(a);
    });
    box.append(h, grid);
    root.appendChild(box);
  }

  const newest = games.slice().reverse();
  section("Tous les jeux disponibles", newest.filter(g => !g.soon));
  section("Jeux à venir", newest.filter(g => g.soon));
})();
