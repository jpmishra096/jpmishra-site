/* Captcha widget (self-hosted, see inc/captcha.php).
   - <div data-captcha></div> in a static page is filled in here and loads its picture when it scrolls into view.
   - Server-rendered widgets (class "cap") only need the refresh button, handled by one delegated listener. */
(function () {
  "use strict";
  var EP = "/api/captcha.php";
  var doc = document;

  function mk(tag, cls, text) { var n = doc.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }

  function refresh(host) {
    var img = host.querySelector(".cap-img"), idEl = host.querySelector('input[name="captcha_id"]'), ans = host.querySelector('input[name="captcha_answer"]');
    if (!img || !idEl) return Promise.resolve();
    img.classList.add("loading"); ans.value = "";
    return fetch(EP + "?new=1", { cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) throw new Error(j && j.error || "x");
        idEl.value = j.id; img.src = EP + "?id=" + j.id; img.classList.remove("loading"); host.removeAttribute("data-cap-error");
      })
      .catch(function (e) {
        img.classList.remove("loading"); host.setAttribute("data-cap-error", "1");
        img.alt = "The security code could not be loaded. Use the refresh button to try again.";
      });
  }

  function build(host) {
    if (host.getAttribute("data-cap-built")) return;
    host.setAttribute("data-cap-built", "1");
    host.className = (host.className + " field cap").trim();
    var lab = mk("label", "", "Type the 5 digits you see"); lab.setAttribute("for", "cap-answer");
    var row = mk("div", "cap-row");
    var img = mk("img", "cap-img loading"); img.width = 190; img.height = 70; img.alt = "Security code: a picture of 5 digits";
    var btn = mk("button", "cap-new", "↻"); btn.type = "button"; btn.setAttribute("data-cap-refresh", ""); btn.setAttribute("aria-label", "Show a different code");
    row.appendChild(img); row.appendChild(btn);
    var id = mk("input"); id.type = "hidden"; id.name = "captcha_id";
    var ans = mk("input"); ans.id = "cap-answer"; ans.name = "captcha_answer"; ans.required = true; ans.maxLength = 5;
    ans.setAttribute("inputmode", "numeric"); ans.setAttribute("pattern", "[0-9]*"); ans.setAttribute("autocomplete", "off");
    host.appendChild(lab); host.appendChild(row); host.appendChild(id); host.appendChild(ans);

    var loaded = false;
    function load() { if (loaded) return; loaded = true; refresh(host); }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "300px" });
      io.observe(host);
    }
    var f = host.closest("form"); if (f) f.addEventListener("focusin", load, { once: true });
    host._capLoad = load;
  }

  function init() { Array.prototype.forEach.call(doc.querySelectorAll("[data-captcha]"), build); }

  doc.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-cap-refresh]");
    if (!b) return;
    var host = b.closest(".cap"); if (host) { if (host._capLoad) host._capLoad(); refresh(host); }
  });

  window.JPCaptcha = {
    refreshAll: function (scope) { Array.prototype.forEach.call((scope || doc).querySelectorAll(".cap"), function (h) { if (h._capLoad) h._capLoad(); refresh(h); }); }
  };
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})();
