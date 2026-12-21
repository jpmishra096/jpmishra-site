/* URL slug generator. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document, inp = doc.getElementById("g-in");
  if (!inp) return;
  function $(s) { return doc.getElementById(s); }
  var out = $("g-out"), sep = $("g-sep"), max = $("g-max"), stop = $("g-stop"), keep = $("g-keep"), base = $("g-base"), full = $("g-full"), notes = $("g-notes"), msg = $("g-msg"), copy = $("g-copy");
  var STOP = "a an the and or but of to in on at for with by from as is are was were be it its this that".split(" ");
  var SPECIAL = { "ß": "ss", "æ": "ae", "Æ": "AE", "ø": "o", "Ø": "O", "œ": "oe", "Œ": "OE", "ð": "d", "þ": "th", "ł": "l", "Ł": "L", "đ": "d", "Đ": "D" };

  function slug(s) {
    s = s.replace(/[ßæÆøØœŒðþłŁđĐ]/g, function (c) { return SPECIAL[c]; });
    s = s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
    s = s.replace(/&/g, " and ").replace(/['’]/g, "").toLowerCase();
    var allowed = keep.checked ? /[^a-z0-9ऀ-ॿ଀-୿]+/g : /[^a-z0-9]+/g;
    var parts = s.replace(allowed, " ").trim().split(/\s+/).filter(Boolean);
    if (stop.checked && parts.length > 1) { var f = parts.filter(function (w) { return STOP.indexOf(w) < 0; }); if (f.length) parts = f; }
    var sp = sep.value, r = parts.join(sp), m = parseInt(max.value, 10);
    if (m > 0 && r.length > m) { r = r.slice(0, m); var cut = r.lastIndexOf(sp); if (cut > m * 0.5) r = r.slice(0, cut); r = r.replace(new RegExp("[" + (sp === "-" ? "\\-" : sp) + "]+$"), ""); }
    return r;
  }
  function update() {
    var lines = inp.value.split("\n"), res = lines.map(function (l) { return l.trim() ? slug(l) : ""; });
    var b = base.value.trim().replace(/\/+$/, "");
    out.value = res.join("\n");
    var first = res.find(function (x) { return x; });
    full.textContent = first ? (b ? b + "/" : "/") + first + "/" : "Your link appears here.";
    notes.textContent = ""; var list = [];
    if (first && first.length > 60) list.push("This slug is " + first.length + " characters. Shorter slugs, around 3 to 5 words, are easier to read and share.");
    if (first && /[^\x00-\x7F]/.test(first)) list.push("This slug has non-English letters. They work, but they turn into long percent codes when copied, so many sites avoid them.");
    if (inp.value.trim() && !res.some(function (x) { return x; })) list.push("Nothing was left after cleaning. If your text is in Hindi or Odia, tick \"Keep Hindi and Odia letters\" or type it in English letters.");
    if (sep.value === "_") list.push("Google recommends hyphens over underscores to separate words in a URL.");
    list.forEach(function (t) { var li = doc.createElement("li"); li.textContent = t; notes.appendChild(li); });
    copy.disabled = !first;
  }
  [inp, sep, max, stop, keep, base].forEach(function (el) { el.addEventListener("input", update); el.addEventListener("change", update); });
  copy.addEventListener("click", function () {
    var ok = function () { msg.textContent = "Copied."; msg.className = "qr-msg"; }, fail = function () { out.select(); msg.textContent = "Select the text and copy it by hand."; msg.className = "qr-msg err"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value).then(ok, fail); else fail();
  });
  $("g-clear").addEventListener("click", function () { inp.value = ""; update(); inp.focus(); });
  update();
})();
