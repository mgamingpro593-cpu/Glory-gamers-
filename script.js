
// GLORY GAMERS - JAVASCRIPT

// MENU
const menuToggle = document.getElementById("menuToggle");
const menuClose = document.getElementById("menuClose");
const sideMenu = document.getElementById("sideMenu");
const overlay = document.getElementById("overlay");

function closeMenu() {
  sideMenu.classList.remove("open");
  overlay.classList.remove("show");
}

menuToggle.addEventListener("click", () => {
  sideMenu.classList.add("open");
  overlay.classList.add("show");
});

menuClose.addEventListener("click", closeMenu);
overlay.addEventListener("click", closeMenu);

document.querySelectorAll(".side-menu a").forEach(link => {
  link.addEventListener("click", closeMenu);
});

// VUES : Accueil (épuré) · Découvrir (jeux populaires) · Jeux (bibliothèque), pilotées par le lien (#home / #discover / #games)
const VIEW_OF = { games: "games", categories: "games", discover: "discover", popular: "discover" };

function applyView() {
  const view = VIEW_OF[location.hash.slice(1)] || "home";
  if (document.body.dataset.view === view) return;
  document.body.dataset.view = view;
  window.scrollTo({ top: 0, behavior: "instant" });
}

window.addEventListener("hashchange", applyView);
applyView();

// RECHERCHE
const searchToggle = document.getElementById("searchToggle");
const searchSection = document.getElementById("searchSection");
const searchInput = document.getElementById("searchInput");

searchToggle.addEventListener("click", () => {
  if (document.body.dataset.view !== "games") location.hash = "#games"; // la recherche s'ouvre dans la bibliothèque
  searchSection.classList.toggle("visible");

  if (searchSection.classList.contains("visible")) {
    searchInput.focus();
  } else {
    searchInput.value = "";
    filterGames();
  }
});

// FILTRAGE DES JEUX
let gameCards = [];
const categoryButtons = document.querySelectorAll(".category");
const noResults = document.getElementById("noResults");
const gameCount = document.getElementById("gameCount");

let selectedCategory = "Tous";

function filterGames() {
  const search = searchInput.value.toLowerCase();
  let visibleCount = 0;

  gameCards.forEach(card => {
    const name = card.dataset.name.toLowerCase();
    const category = card.dataset.category;

    const matchesSearch = name.includes(search);
    const matchesCategory =
      selectedCategory === "Tous" ||
      category === selectedCategory;

    const visible = matchesSearch && matchesCategory;

    card.style.display = visible ? "" : "none";

    if (visible) visibleCount++;
  });

  noResults.hidden = visibleCount !== 0;
  gameCount.textContent = visibleCount + " jeux";
}

searchInput.addEventListener("input", filterGames);

categoryButtons.forEach(button => {
  button.addEventListener("click", () => {
    categoryButtons.forEach(btn => btn.classList.remove("active"));

    button.classList.add("active");
    selectedCategory = button.dataset.category;

    filterGames();
  });
});

// CARROUSEL : vidéos YouTube qui se lancent toutes seules (sans son) et défilent toutes seules
const carousel = document.getElementById("carousel");
const slides = Array.from(carousel.querySelectorAll(".hero-card"));
const dotsContainer = document.getElementById("carouselDots");
const soundToggle = document.getElementById("soundToggle");

let currentSlide = 0;
let muted = true;
let inView = true;
const players = [];

slides.forEach((slide, index) => {
  const dot = document.createElement("button");

  dot.setAttribute("aria-label", "Afficher le jeu " + (index + 1));

  dot.addEventListener("click", () => {
    currentSlide = index;
    showSlide();
  });

  dotsContainer.appendChild(dot);
});

const dots = dotsContainer.querySelectorAll("button");

function updateDots() {
  dots.forEach((dot, index) => {
    dot.classList.toggle("active", index === currentSlide);
  });
}

// Lit la vidéo affichée, met les autres en pause (et les remet au début).
// On n'envoie un ordre que si l'état change : chaque ordre fait réapparaître l'icône pause/lecture de YouTube.
function playCurrent() {
  if (apiReady && inView && !players[currentSlide]) makePlayer(currentSlide);
  players.forEach((p, i) => {
    if (!p || !p.playVideo) return;
    try {
      const st = p.getPlayerState();
      const running = st === 1 || st === 3;
      if (i === currentSlide && inView) {
        if (muted) p.mute(); else p.unMute();
        if (!running) p.playVideo();
      } else if (running) {
        p.pauseVideo();
        p.seekTo(0, true);
      }
    } catch (e) {}
  });
}

function showSlide() {
  carousel.scrollTo({
    left: slides[currentSlide].offsetLeft - slides[0].offsetLeft,
    behavior: "smooth"
  });
  updateDots();
  playCurrent();
}

function nextSlide() {
  currentSlide = (currentSlide + 1) % slides.length;
  showSlide();
}

document.getElementById("nextSlide").addEventListener("click", nextSlide);

document.getElementById("previousSlide").addEventListener("click", () => {
  currentSlide = (currentSlide - 1 + slides.length) % slides.length;
  showSlide();
});

// Glissement du doigt : on suit la diapositive affichée
let scrollTimer;
carousel.addEventListener("scroll", () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => {
    const step = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : carousel.clientWidth;
    const i = Math.round(carousel.scrollLeft / step);
    if (i >= 0 && i < slides.length && i !== currentSlide) {
      currentSlide = i;
      updateDots();
      playCurrent();
    }
  }, 120);
});

// Bouton son (les navigateurs n'autorisent le démarrage automatique que sans son)
soundToggle.addEventListener("click", () => {
  muted = !muted;
  soundToggle.textContent = muted ? "🔇" : "🔊";
  soundToggle.setAttribute("aria-label", muted ? "Activer le son" : "Couper le son");
  playCurrent();
});

// On met en pause quand le carrousel n'est plus à l'écran (autre vue, autre page) ; YouTube ne se charge qu'au premier affichage
if ("IntersectionObserver" in window) {
  new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    if (inView) loadYouTube();
    playCurrent();
  }, { threshold: 0.25 }).observe(carousel);
} else {
  loadYouTube();
}

// Le titre de chaque diapo est celui de sa propre vidéo (modifiable : data-title / data-sub sur l'article)
function labelSlide(i) {
  const slide = slides[i], p = players[i];
  if (!slide || !p || !p.getVideoData) return;
  try {
    const d = p.getVideoData() || {};
    const title = slide.dataset.title || d.title;
    if (title) slide.querySelector(".vid-title").textContent = title;
    const sub = slide.dataset.sub || (d.author ? "Bande-annonce · " + d.author : "");
    if (sub) slide.querySelector(".vid-sub").textContent = sub;
  } catch (e) {}
}

// Lecteurs YouTube : un seul à la fois au départ (la suivante est préparée en arrière-plan) pour ne pas ralentir l'app
let apiReady = false;
let ytRequested = false;

function makePlayer(i) {
  const slide = slides[i];
  const slot = slide && slide.querySelector(".yt-slot");
  const id = slide && slide.dataset.video;
  if (!slot || !id || players[i]) return;
  const vars = { autoplay: 0, mute: 1, controls: 0, rel: 0, modestbranding: 1, playsinline: 1, disablekb: 1, fs: 0, iv_load_policy: 3 };
  if (/^https?:$/.test(location.protocol)) vars.origin = location.origin;
  players[i] = new YT.Player(slot, {
    videoId: id,
    playerVars: vars,
    events: {
      onReady: e => { e.target.mute(); labelSlide(i); if (i === currentSlide) playCurrent(); },
      onStateChange: e => {
        labelSlide(i);
        // la vidéo n'est visible que pendant la lecture : aucun bouton pause ni logo YouTube n'apparaît
        // (affichée 1 s après le début de la lecture, pour laisser passer les icônes de démarrage)
        clearTimeout(slide._reveal);
        if (e.data === YT.PlayerState.PLAYING) {
          slide._reveal = setTimeout(() => slide.classList.add("playing"), 1000);
          // on prépare la vidéo suivante une fois celle-ci bien lancée
          setTimeout(() => { if (apiReady) makePlayer((currentSlide + 1) % slides.length); }, 3000);
        } else if (e.data !== YT.PlayerState.BUFFERING) {
          slide.classList.remove("playing");
        }
        // fin de la vidéo : on passe à la suivante toute seule
        if (e.data === YT.PlayerState.ENDED && i === currentSlide) nextSlide();
      },
      // vidéo indisponible : on saute à la suivante
      onError: () => { if (i === currentSlide) setTimeout(nextSlide, 1500); }
    }
  });
}

window.onYouTubeIframeAPIReady = () => {
  apiReady = true;
  playCurrent();
};

function loadYouTube() {
  if (ytRequested) return;
  ytRequested = true;
  const tag = document.createElement("script");
  tag.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(tag);
  // Si YouTube ne se charge pas : les images défilent seules toutes les 6 secondes
  setTimeout(() => {
    if (!apiReady && slides.length > 1) setInterval(nextSlide, 6000);
  }, 8000);
}

updateDots();

// AFFICHAGE DES JEUX (liste de base + jeux ajoutés depuis l'espace admin)
const gamesGrid = document.getElementById("gamesGrid");

function renderGames(games) {
  gamesGrid.innerHTML = "";

  games.forEach(game => {
    const card = document.createElement("article");
    card.className = "game-card";
    card.dataset.id = game.id;
    card.dataset.name = game.name;
    card.dataset.category = game.category;
    card.tabIndex = 0;
    card.setAttribute("role", "link");
    card.setAttribute("aria-label", "Ouvrir la page de " + game.name);

    const imageBox = document.createElement("div");
    imageBox.className = "game-image";
    const img = document.createElement("img");
    if (/^\/api\/image\?id=[a-f0-9]{32}$/.test(game.logo || "")) {
      img.src = game.logo;
      imageBox.classList.add("logo-mode");
      imageBox.style.setProperty("--bg", "url('" + game.logo + "')");
    } else if (game.cover) {
      img.src = game.cover;
    }
    img.alt = game.name;
    img.loading = "lazy";
    img.decoding = "async";
    const platform = document.createElement("span");
    platform.className = "game-platform";
    platform.textContent = String(game.platform || "").toUpperCase();
    imageBox.append(img, platform);
    if (game.premium) {
      const lock = document.createElement("span");
      lock.className = "game-lock";
      lock.textContent = "💎 PREMIUM";
      imageBox.appendChild(lock);
    }

    const info = document.createElement("div");
    info.className = "game-info";
    const title = document.createElement("h3");
    title.textContent = game.name;
    const genre = document.createElement("p");
    genre.textContent = game.genre || game.category;
    const link = document.createElement("a");
    link.className = "download-btn";
    link.href = "game.html?id=" + encodeURIComponent(game.id);
    link.textContent = "Voir le jeu ";
    const arrow = document.createElement("span");
    arrow.textContent = "›";
    link.appendChild(arrow);
    const meta = document.createElement("p");
    meta.className = "game-meta";
    meta.hidden = true;
    info.append(title, genre, meta, link);

    card.append(imageBox, info);

    const open = () => { window.location.href = link.href; };
    card.addEventListener("click", open);
    card.addEventListener("keydown", e => {
      if (e.key === "Enter") open();
    });

    gamesGrid.appendChild(card);
  });

  gameCards = Array.from(gamesGrid.querySelectorAll(".game-card"));
  filterGames();
  fillStats();
  renderHome(games);
}

// Note moyenne et nombre de téléchargements sur chaque carte
let gameStats = null;
const shortCount = n => (n >= 1e6 ? (Math.round(n / 1e5) / 10).toLocaleString("fr-FR") + " M" : n >= 1e3 ? (Math.round(n / 100) / 10).toLocaleString("fr-FR") + " k" : String(n));

function fillStats() {
  if (!gameStats) return;
  gameCards.forEach(card => {
    const st = gameStats[card.dataset.id];
    const meta = card.querySelector(".game-meta");
    if (!st || !meta) return;
    meta.textContent = "";
    if (st.count) {
      const star = document.createElement("span");
      star.className = "gm-star";
      star.textContent = "★ " + st.rating.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      meta.appendChild(star);
    }
    if (st.downloads) meta.appendChild(Object.assign(document.createElement("span"), { textContent: "⬇ " + shortCount(st.downloads) }));
    meta.hidden = !meta.childNodes.length;
  });
}

fetch("/api/gamestats", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
  .then(r => (r.ok ? r.json() : null))
  .then(d => { if (d && d.stats) { gameStats = d.stats; fillStats(); renderHome(); } })
  .catch(() => {});

// ACCUEIL : « À la une » + Top 10 (jeux de la bibliothèque)
let homeGames = [];
let homeTab = "dl";
function homePic(g) { return g.cover || (/^\/api\/image\?id=[a-f0-9]{32}$/.test(g.logo || "") ? g.logo : ""); }
function homeCard(g, rank) {
  const a = document.createElement("a");
  a.className = "hm-card";
  a.href = "game.html?id=" + encodeURIComponent(g.id);
  const pic = document.createElement("div");
  pic.className = "hm-pic";
  const src = homePic(g);
  if (src) { const im = document.createElement("img"); im.src = src; im.alt = g.name; im.loading = "lazy"; im.decoding = "async"; pic.appendChild(im); }
  const pill = document.createElement("span");
  pill.className = "hm-pill";
  pill.textContent = String(g.category || g.platform || "Jeu").toUpperCase();
  pic.appendChild(pill);
  if (g.premium) pic.appendChild(Object.assign(document.createElement("span"), { className: "hm-prem", textContent: "💎" }));
  if (rank) pic.appendChild(Object.assign(document.createElement("span"), { className: "hm-rank", textContent: rank }));
  const info = document.createElement("div");
  info.className = "hm-info";
  info.appendChild(Object.assign(document.createElement("strong"), { textContent: g.name }));
  info.appendChild(Object.assign(document.createElement("small"), { textContent: g.genre || g.platform || g.category || "" }));
  const st = gameStats && gameStats[g.id];
  if (st && (st.count || st.downloads)) {
    const m = document.createElement("span");
    m.className = "hm-meta";
    m.textContent = [st.count ? "★ " + st.rating.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "", st.downloads ? "⬇ " + shortCount(st.downloads) : ""].filter(Boolean).join("  ·  ");
    info.appendChild(m);
  }
  a.append(pic, info);
  return a;
}
function renderHome(games) {
  if (games) homeGames = games;
  const feat = document.getElementById("hmFeatured"), top = document.getElementById("hmTop");
  if (!feat || !top) return;
  const withPic = homeGames.filter(g => homePic(g));
  const recent = withPic.slice().reverse();
  feat.innerHTML = "";
  recent.slice(0, 6).forEach(g => feat.appendChild(homeCard(g)));
  document.getElementById("hmFeaturedBlock").hidden = !feat.children.length;

  let list = withPic.slice();
  if (homeTab === "dl") list.sort((a, b) => ((gameStats && gameStats[b.id] && gameStats[b.id].downloads) || 0) - ((gameStats && gameStats[a.id] && gameStats[a.id].downloads) || 0));
  else if (homeTab === "rate") list.sort((a, b) => ((gameStats && gameStats[b.id] && gameStats[b.id].rating) || 0) - ((gameStats && gameStats[a.id] && gameStats[a.id].rating) || 0));
  else list = recent;
  top.innerHTML = "";
  list.slice(0, 10).forEach((g, i) => top.appendChild(homeCard(g, i + 1)));
  top.scrollLeft = 0;
  document.getElementById("hmTopBlock").hidden = !top.children.length;

  // Suite verticale : tous les autres jeux, qui descendent sous le Top 10
  const more = document.getElementById("hmMore");
  if (more) {
    more.innerHTML = "";
    homeGames.slice().reverse().slice(0, 24).forEach(g => more.appendChild(homeCard(g)));
    document.getElementById("hmMoreBlock").hidden = !more.children.length;
  }
}
document.getElementById("hmTabs") && document.getElementById("hmTabs").addEventListener("click", e => {
  const b = e.target.closest("button[data-tab]");
  if (!b) return;
  homeTab = b.dataset.tab;
  document.querySelectorAll("#hmTabs button").forEach(x => x.classList.toggle("on", x === b));
  renderHome();
});


// Accueil : vignettes des tutoriels
(function () {
  const box = document.getElementById("hmTut");
  if (!box || !window.TUTORIALS) return;
  const titles = {};
  window.TUTORIALS.forEach((t, i) => {
    const a = document.createElement("a");
    a.className = "hm-card";
    a.href = "tutoriels.html";
    a.innerHTML = '<div class="hm-pic"><span class="hm-pill">TUTORIEL</span><span class="hm-play">▶</span></div><div class="hm-info"><strong></strong><small>Vidéo tutoriel</small></div>';
    a.querySelector(".hm-pic").style.backgroundImage = "url('https://i.ytimg.com/vi/" + t.id + "/hqdefault.jpg')";
    a.querySelector("strong").textContent = t.title;
    titles[t.id] = a;
    box.appendChild(a);
  });
  window.loadTutorialTitles(t => { const a = titles[t.id]; if (a) a.querySelector("strong").textContent = t.title; });
})();

renderGames(GAMES);
loadAllGames().then(renderGames);

// ANNÉE AUTOMATIQUE
const footerText = document.querySelector(".footer p");

if (footerText) {
  footerText.textContent =
    "© " + new Date().getFullYear() +
    " Glory Gamers. Tous droits réservés.";
}
