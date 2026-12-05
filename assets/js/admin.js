/* Private area helpers: ask before anything is deleted. */
document.addEventListener("submit", function (e) {
  var f = e.target, m = f && f.getAttribute && f.getAttribute("data-confirm");
  if (m && !window.confirm(m)) e.preventDefault();
});
