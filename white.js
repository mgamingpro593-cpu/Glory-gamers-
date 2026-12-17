/* Thème blanc sur toute l'application (le thème clair du site, appliqué partout et en permanence) */
(function () {
  var d = document.documentElement;
  function force() { if (d.getAttribute("data-theme") !== "light") d.setAttribute("data-theme", "light"); }
  force();
  try { new MutationObserver(force).observe(d, { attributes: true, attributeFilter: ["data-theme"] }); } catch (e) {}
  document.addEventListener("DOMContentLoaded", function () {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", "#ffffff");
  });
})();
