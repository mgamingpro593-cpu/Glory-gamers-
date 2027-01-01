// FEUX D'ARTIFICE 2027 : 10 secondes, une fois par visite
(function () {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try { if (sessionStorage.getItem("gg_feux2027")) return; sessionStorage.setItem("gg_feux2027", "1"); } catch (e) {}
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:999;pointer-events:none;transition:opacity 1s";
  document.body.appendChild(cv);
  const x = cv.getContext("2d");
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  const colors = ["#ff2d75", "#ffb300", "#00a8e8", "#7c3aed", "#10b981"];
  let bits = [], last = 0, start = 0;
  function frame(t) {
    if (!start) start = t;
    const age = t - start;
    if (age > 10000) return cv.remove();
    if (age > 9000) cv.style.opacity = "0";
    x.clearRect(0, 0, W, H);
    if (t - last > 380 && age < 8500) {
      last = t;
      const px = W * (0.1 + Math.random() * 0.8), py = H * (0.1 + Math.random() * 0.45), c = colors[Math.floor(Math.random() * colors.length)];
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * Math.PI * 2, v = 1.5 + Math.random() * 3;
        bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c });
      }
    }
    bits = bits.filter(p => p.life > 0);
    bits.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.04; p.vx *= 0.98; p.life -= 0.014;
      x.globalAlpha = Math.max(0, p.life); x.fillStyle = p.c;
      x.beginPath(); x.arc(p.x, p.y, 3, 0, 7); x.fill();
    });
    x.globalAlpha = 1;
    const size = Math.min(W * 0.28, 150) * (1 + Math.sin(t / 250) * 0.04);
    const g = x.createLinearGradient(W * 0.2, 0, W * 0.8, 0);
    g.addColorStop(0, "#ff2d75"); g.addColorStop(0.5, "#7c3aed"); g.addColorStop(1, "#00a8e8");
    x.font = "800 " + size + "px Outfit, system-ui, sans-serif";
    x.textAlign = "center"; x.textBaseline = "middle";
    x.lineWidth = 8; x.strokeStyle = "#fff"; x.strokeText("2027", W / 2, H * 0.42);
    x.fillStyle = g; x.fillText("2027", W / 2, H * 0.42);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
