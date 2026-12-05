/* Runs before first paint: enables JS styles and applies the saved theme (prevents a flash). */
(function (d) {
  var h = d.documentElement;
  h.className = h.className.replace("no-js", "js");
  try {
    var t = localStorage.getItem("theme");
    if (t === "light" || t === "dark") h.setAttribute("data-theme", t);
  } catch (e) {}
})(document);
