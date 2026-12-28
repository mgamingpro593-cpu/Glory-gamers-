/* Décoration de fin d'année : neige douce, guirlande, bandeau avec compte à rebours.
   S'active automatiquement du 1er décembre au 7 janvier. Pour la forcer : mets FORCE = true. */
(function () {
  if (window.__ggFete || /admin\.html/i.test(location.pathname)) return;
  var FORCE = false;
  var now = new Date(), m = now.getMonth(), d = now.getDate();
  var on = FORCE || m === 11 || (m === 0 && d <= 7);
  if (!on) return;
  window.__ggFete = true;

  var css = [
    '.fete-snow{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:40}',
    '.fete-snow i{position:absolute;top:-14px;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:var(--c);opacity:var(--o);',
    'box-shadow:0 0 6px var(--c);animation:feteFall var(--t) linear var(--d) infinite;will-change:transform}',
    '@keyframes feteFall{0%{transform:translate3d(0,-20px,0)}50%{transform:translate3d(var(--w),55vh,0)}100%{transform:translate3d(calc(var(--w)*-1),112vh,0)}}',
    '.fete-garland{position:absolute;left:0;right:0;top:100%;height:34px;pointer-events:none;z-index:5;overflow:hidden}',
    '.fete-garland svg{position:absolute;left:0;top:0;width:100%;height:20px}',
    '.fete-garland b{position:absolute;top:var(--y);left:var(--x);width:9px;height:13px;border-radius:50% 50% 55% 55%;background:var(--c);',
    'box-shadow:0 0 9px 2px var(--c);animation:feteTwinkle 1.8s ease-in-out var(--d) infinite}',
    '.fete-garland b::before{content:"";position:absolute;left:2px;top:-4px;width:5px;height:5px;background:#9a9fbd;border-radius:1px}',
    '@keyframes feteTwinkle{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(.85)}}',
    '.fete-banner{position:relative;margin:0 5% 18px;padding:16px 18px;border-radius:24px;overflow:hidden;color:#fff;display:flex;align-items:center;gap:14px;',
    'background:linear-gradient(120deg,#c8102e,#e2455a 55%,#d4a22a);box-shadow:0 16px 30px -16px rgba(200,16,46,.65);text-decoration:none}',
    '.fete-banner::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 85% 20%,rgba(255,255,255,.35),transparent 45%);pointer-events:none}',
    '.fete-banner .fe-ico{flex:none;font-size:38px;filter:drop-shadow(0 4px 6px rgba(0,0,0,.25));animation:feteBob 3s ease-in-out infinite}',
    '@keyframes feteBob{50%{transform:translateY(-4px) rotate(-6deg)}}',
    '.fete-banner strong{display:block;font-size:19px;font-weight:800;letter-spacing:-.2px}',
    '.fete-banner small{display:block;margin-top:2px;font-size:13px;opacity:.95}',
    '.fete-count{margin-left:auto;flex:none;text-align:center;padding:8px 12px;border-radius:16px;background:rgba(255,255,255,.2);backdrop-filter:blur(4px);font-weight:800;font-size:17px;line-height:1.05}',
    '.fete-count small{display:block;font-size:10px;font-weight:600;opacity:.9;margin:0}',
    '[data-theme="light"] .gn-track{box-shadow:0 14px 34px rgba(40,50,120,.18),0 -2px 0 #fff inset}',
    '@media(max-width:380px){.fete-banner .fe-ico{font-size:30px}.fete-banner strong{font-size:16px}}',
    '@media(prefers-reduced-motion:reduce){.fete-snow,.fete-garland b,.fete-banner .fe-ico{animation:none}.fete-snow{display:none}}'
  ].join("");
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  function ready(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }

  ready(function () {
    // Neige douce (couleurs visibles sur fond blanc)
    var snow = document.createElement("div");
    snow.className = "fete-snow";
    snow.setAttribute("aria-hidden", "true");
    var cols = ["#9ec9ff", "#c6b6ff", "#ffffff", "#ffd27a", "#ffb3c1"];
    var n = window.innerWidth < 600 ? 26 : 46;
    for (var i = 0; i < n; i++) {
      var f = document.createElement("i");
      var s = 4 + Math.random() * 7;
      var c = cols[i % cols.length];
      f.style.cssText = "--x:" + (Math.random() * 100).toFixed(1) + "%;--s:" + s.toFixed(1) + "px;--c:" + c + ";--o:" + (c === "#ffffff" ? .95 : .7).toFixed(2) +
        ";--t:" + (9 + Math.random() * 10).toFixed(1) + "s;--d:-" + (Math.random() * 16).toFixed(1) + "s;--w:" + (10 + Math.random() * 40).toFixed(0) + "px";
      if (c === "#ffffff") f.style.boxShadow = "0 0 0 1px #c9d3f5, 0 0 6px #b9c6f2";
      snow.appendChild(f);
    }
    document.body.appendChild(snow);

    // Guirlande sous l'en-tête
    var header = document.querySelector(".header");
    if (header) {
      if (getComputedStyle(header).position === "static") header.style.position = "relative";
      var g = document.createElement("div");
      g.className = "fete-garland";
      g.setAttribute("aria-hidden", "true");
      var svg = '<svg viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 2 Q25 22 50 2 T100 2 T150 2 T200 2 T250 2 T300 2 T350 2 T400 2" fill="none" stroke="#7d84ad" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg>';
      var bulbs = "", bc = ["#ef4444", "#22c55e", "#f59e0b", "#3b82f6", "#ec4899"];
      for (var k = 0; k < 16; k++) {
        var x = (k + 0.5) * 6.25; // 16 ampoules sur la largeur
        var y = (k % 2 ? 11 : 4); // alterne creux / sommet de la guirlande
        bulbs += '<b style="--x:calc(' + x.toFixed(2) + '% - 4px);--y:' + (y + 2) + 'px;--c:' + bc[k % bc.length] + ';--d:-' + ((k * 0.37) % 1.8).toFixed(2) + 's"></b>';
      }
      g.innerHTML = svg + bulbs;
      header.appendChild(g);
    }

    // Bandeau « Joyeuses fêtes » + compte à rebours (accueil uniquement)
    var host = document.querySelector(".hm");
    if (host) {
      var year = new Date().getMonth() === 11 ? new Date().getFullYear() + 1 : new Date().getFullYear();
      var target = new Date(year, 0, 1, 0, 0, 0).getTime();
      var b = document.createElement("div");
      b.className = "fete-banner";
      var left = target - Date.now();
      var cnt = left > 0 ? '<div class="fete-count"><span id="feteD">0</span><small>jours</small></div>' : "";
      b.innerHTML = '<span class="fe-ico">🎄</span><div><strong>Joyeuses fêtes !</strong><small>' + (left > 0 ? "Bonne année " + year + " dans…" : "Bonne année " + year + " 🎉") + "</small></div>" + cnt;
      host.insertBefore(b, host.firstChild);
      var el = document.getElementById("feteD");
      if (el) el.textContent = Math.max(0, Math.ceil(left / 86400000));
    }
  });
})();
