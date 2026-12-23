/* Free meta tag previewer. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  function $(s) { return doc.querySelector(s); }
  var T = $("#m-title"), D = $("#m-desc"), U = $("#m-url"), S = $("#m-site");
  if (!T || !D) return;

  var ctx = doc.createElement("canvas").getContext("2d");
  var TITLE_FONT = "20px Arial, Helvetica, sans-serif", DESC_FONT = "14px Arial, Helvetica, sans-serif";
  var LIM = { titleD: 600, descD: 920, descM: 680 };

  function w(text, font) { ctx.font = font; return ctx.measureText(text).width; }
  function clip(text, max, font) {
    text = text.replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
    if (!text || w(text, font) <= max) return text;
    var lo = 0, hi = text.length;
    while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (w(text.slice(0, mid) + "…", font) <= max) lo = mid; else hi = mid - 1; }
    return text.slice(0, lo).replace(/\s+$/, "") + "…";
  }
  function host(v) {
    v = (v || "").replace(/^\s+|\s+$/g, "");
    if (!v) return { host: "example.com", crumb: "https://example.com", full: "" };
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = "https://" + v;
    try {
      var u = new URL(v), path = u.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
      return { host: u.hostname.replace(/^www\./, ""), crumb: u.protocol + "//" + u.hostname + (path.length ? " › " + path.join(" › ") : ""), full: u.href };
    } catch (e) { return { host: "example.com", crumb: "https://example.com", full: "" }; }
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function set(id, t) { var el = $(id); if (el) el.textContent = t; }

  function meter(id, value, lo, hi, max, unit) {
    var el = $(id); if (!el) return;
    var pct = Math.min(100, Math.round(value / max * 100)), state = "empty", label = "Empty";
    if (value > 0) {
      if (value > max) { state = "bad"; label = "Too long, it will be cut off"; }
      else if (value < lo) { state = "warn"; label = "Short, you have room to say more"; }
      else if (value >= lo && value <= hi) { state = "good"; label = "Good length"; }
      else { state = "warn"; label = "Close to the limit"; }
    }
    el.className = "meter " + state;
    el.firstElementChild.style.width = (value ? Math.max(pct, 3) : 0) + "%";
    el.nextElementSibling.textContent = label + (value ? " (" + unit + ")" : "");
  }

  function update() {
    var title = T.value.replace(/\s+/g, " ").trim(), desc = D.value.replace(/\s+/g, " ").trim(), h = host(U.value);
    var site = S.value.trim() || h.host;
    var tPx = Math.round(w(title, TITLE_FONT)), dPx = Math.round(w(desc, DESC_FONT));

    set("#p-site", site); set("#p-crumb", h.crumb);
    set("#p-title", clip(title, LIM.titleD, TITLE_FONT) || "Your page title appears here");
    set("#p-desc", clip(desc, LIM.descD, DESC_FONT) || "Your meta description appears here. Write one or two sentences that make a searcher want to click.");
    set("#pm-site", site); set("#pm-crumb", h.crumb);
    set("#pm-title", clip(title, LIM.titleD * 1.9, TITLE_FONT) || "Your page title appears here");
    set("#pm-desc", clip(desc, LIM.descM * 2.6, DESC_FONT) || "Your meta description appears here.");
    $("#p-title").classList.toggle("ph", !title); $("#pm-title").classList.toggle("ph", !title);
    $("#p-desc").classList.toggle("ph", !desc); $("#pm-desc").classList.toggle("ph", !desc);

    set("#s-domain", h.host.toUpperCase());
    set("#s-title", clip(title, 560, "bold 16px Arial, Helvetica, sans-serif") || "Your page title appears here");
    set("#s-desc", clip(desc, 520, "14px Arial, Helvetica, sans-serif") || "Your description appears here.");

    set("#c-title", title.length + " characters, about " + tPx + " px of 600 px");
    set("#c-desc", desc.length + " characters, about " + dPx + " px of 920 px (desktop)");
    meter("#mt-title", tPx, 300, 580, 600, tPx + " px");
    meter("#mt-desc", dPx, 500, 900, 920, dPx + " px");

    var tags = [];
    if (title) tags.push("<title>" + esc(title) + "</title>");
    if (desc) tags.push('<meta name="description" content="' + esc(desc) + '">');
    if (h.full) tags.push('<link rel="canonical" href="' + esc(h.full) + '">');
    if (title) tags.push('<meta property="og:title" content="' + esc(title) + '">');
    if (desc) tags.push('<meta property="og:description" content="' + esc(desc) + '">');
    if (h.full) tags.push('<meta property="og:url" content="' + esc(h.full) + '">');
    if (title || desc) { tags.push('<meta property="og:type" content="website">'); tags.push('<meta name="twitter:card" content="summary_large_image">'); }
    $("#m-out").value = tags.join("\n");
    $("#m-copy").disabled = !tags.length;
  }

  $("#m-copy").addEventListener("click", function () {
    var out = $("#m-out"), msg = $("#m-msg");
    function ok() { msg.textContent = "Copied. Paste the tags inside the <head> of your page."; }
    function fail() { out.focus(); out.select(); msg.textContent = "Press Ctrl+C (or Cmd+C) to copy the selected tags."; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value).then(ok, fail);
    else { try { out.focus(); out.select(); doc.execCommand("copy") ? ok() : fail(); } catch (e) { fail(); } }
  });
  $("#m-example").addEventListener("click", function () {
    T.value = "Free QR Code Generator: No Ads, No Sign-up (PNG, JPG, SVG)";
    D.value = "Make a free QR code for a link, PDF, contact, text, SMS, email or phone. No ads, no sign-up, nothing stored. Download PNG, JPG or SVG.";
    U.value = "https://www.jpmishra.com/tools/qr-code-generator/"; S.value = "Jyoti Prakash Mishra"; update();
  });
  $("#m-clear").addEventListener("click", function () { T.value = ""; D.value = ""; U.value = ""; S.value = ""; update(); T.focus(); });
  [T, D, U, S].forEach(function (el) { el.addEventListener("input", update); });
  $("#m-form").addEventListener("submit", function (e) { e.preventDefault(); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(update);
  update();
})();
