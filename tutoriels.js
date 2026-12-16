// Tutoriels : pour en ajouter un, copie une ligne avec l'identifiant de la vidéo YouTube (la partie après youtu.be/)
window.TUTORIALS = [
  { id: "7Cohjq5dGrs", title: "Tutoriel 1" },
  { id: "0_SmiocXJXk", title: "Tutoriel 2" },
  { id: "dzjavZObr2I", title: "Tutoriel 3" }
];

// Récupère le vrai titre de chaque vidéo sur YouTube (si possible)
window.loadTutorialTitles = function (onTitle) {
  window.TUTORIALS.forEach(t => {
    fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + t.id))
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d && d.title) { t.title = d.title; t.author = d.author_name; onTitle && onTitle(t); } })
      .catch(() => {});
  });
};

// Page tutoriels : miniature -> lecture sur place
(function () {
  const box = document.getElementById("tutList");
  if (!box) return;
  const cards = {};
  window.TUTORIALS.forEach((t, i) => {
    const c = document.createElement("article");
    c.className = "tut-card";
    c.style.setProperty("--i", i);
    const thumb = document.createElement("button");
    thumb.type = "button";
    thumb.className = "tut-thumb";
    thumb.setAttribute("aria-label", "Lire la vidéo");
    thumb.style.backgroundImage = "url('https://i.ytimg.com/vi/" + t.id + "/hqdefault.jpg')";
    thumb.innerHTML = '<span class="tut-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span><span class="tut-num">Tuto ' + (i + 1) + "</span>";
    thumb.onclick = () => {
      const f = document.createElement("iframe");
      f.src = "https://www.youtube.com/embed/" + t.id + "?autoplay=1&rel=0&playsinline=1&modestbranding=1";
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.title = t.title;
      thumb.replaceWith(f);
    };
    const info = document.createElement("div");
    info.className = "tut-info";
    const h = document.createElement("h3");
    h.textContent = t.title;
    const p = document.createElement("p");
    p.textContent = "Vidéo tutoriel";
    info.append(h, p);
    c.append(thumb, info);
    box.appendChild(c);
    cards[t.id] = { h, p };
  });
  window.loadTutorialTitles(t => { cards[t.id].h.textContent = t.title; if (t.author) cards[t.id].p.textContent = t.author; });
})();
