/* LinkedIn post formatter. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  var ta = doc.getElementById("f-text");
  if (!ta) return;
  function $(s) { return doc.querySelector(s); }

  function range(startCap, startLow, startDig, exceptions) {
    var m = {}, i;
    for (i = 0; i < 26; i++) { m[String.fromCharCode(65 + i)] = String.fromCodePoint(startCap + i); m[String.fromCharCode(97 + i)] = String.fromCodePoint(startLow + i); }
    if (startDig) for (i = 0; i < 10; i++) m[String(i)] = String.fromCodePoint(startDig + i);
    if (exceptions) for (var k in exceptions) m[k] = exceptions[k];
    return m;
  }
  var STYLES = {
    bold: range(0x1D400, 0x1D41A, 0x1D7CE),
    italic: range(0x1D434, 0x1D44E, 0, { h: "ℎ" }),
    bolditalic: range(0x1D468, 0x1D482, 0),
    mono: range(0x1D670, 0x1D68A, 0x1D7F6)
  };
  var REV = {};
  Object.keys(STYLES).forEach(function (s) { Object.keys(STYLES[s]).forEach(function (k) { REV[STYLES[s][k]] = k; }); });

  function apply(text, style) {
    return Array.from(text).map(function (ch) {
      if (style === "plain") return REV[ch] || ch;
      var plain = REV[ch] || ch;
      return STYLES[style][plain] || ch;
    }).join("");
  }
  function sel() {
    var s = ta.selectionStart, e = ta.selectionEnd;
    if (s === e) { s = 0; e = ta.value.length; }
    return [s, e];
  }
  function replaceRange(s, e, str) {
    var v = ta.value; ta.value = v.slice(0, s) + str + v.slice(e);
    ta.focus(); ta.setSelectionRange(s, s + str.length); update();
  }
  Array.prototype.forEach.call(doc.querySelectorAll("[data-style]"), function (b) {
    b.addEventListener("click", function () { var r = sel(); if (r[0] === r[1]) return; replaceRange(r[0], r[1], apply(ta.value.slice(r[0], r[1]), b.getAttribute("data-style"))); });
  });
  function insertLines(fn) {
    var r = sel(), chunk = ta.value.slice(r[0], r[1]);
    if (!chunk) { insertAtCursor(fn("", 0)); return; }
    var i = 0, out = chunk.split("\n").map(function (l) { if (!l.trim()) return l; return fn(l, i++); }).join("\n");
    replaceRange(r[0], r[1], out);
  }
  function insertAtCursor(s) { var p = ta.selectionStart, v = ta.value; ta.value = v.slice(0, p) + s + v.slice(ta.selectionEnd); ta.focus(); ta.setSelectionRange(p + s.length, p + s.length); update(); }
  var ACT = {
    bullets: function () { insertLines(function (l) { return "• " + l.replace(/^[•\-*]\s*/, ""); }); },
    numbers: function () { insertLines(function (l, i) { return (i + 1) + ". " + l.replace(/^\d+[.)]\s*/, ""); }); },
    arrows: function () { insertLines(function (l) { return "→ " + l.replace(/^→\s*/, ""); }); },
    ticks: function () { insertLines(function (l) { return "✓ " + l.replace(/^✓\s*/, ""); }); },
    divider: function () { insertAtCursor("\n———\n"); },
    spaces: function () { ta.value = ta.value.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim(); update(); }
  };
  Array.prototype.forEach.call(doc.querySelectorAll("[data-act]"), function (b) { b.addEventListener("click", function () { ACT[b.getAttribute("data-act")](); }); });

  var LIMITS = [["Post", 3000], ["Profile headline", 220], ["About section", 2600], ["Comment", 1250], ["Connection note", 300]];
  var limBox = $("#f-limits"), cnt = $("#f-count"), lines = $("#f-lines"), pd = $("#f-prev-d"), pm = $("#f-prev-m"), msg = $("#f-msg"), copyBtn = $("#f-copy");
  var limRows = LIMITS.map(function (l) {
    var row = doc.createElement("div"); row.className = "limit";
    var a = doc.createElement("span"); a.textContent = l[0];
    var bar = doc.createElement("div"); bar.className = "bar"; var i = doc.createElement("i"); bar.appendChild(i);
    var b = doc.createElement("b"); row.appendChild(a); row.appendChild(bar); row.appendChild(b); limBox.appendChild(row);
    return { row: row, i: i, b: b, max: l[1] };
  });
  function preview(el, text, cut) {
    el.textContent = "";
    var cp = Array.from(text);
    if (!cp.length) { el.textContent = "Your post preview appears here."; el.className = "li-prev ph"; return; }
    el.className = "li-prev";
    if (cp.length <= cut) { el.textContent = text; return; }
    var shown = cp.slice(0, cut).join("").replace(/\s+\S*$/, "");
    el.appendChild(doc.createTextNode(shown + "… "));
    var s = doc.createElement("span"); s.className = "more"; s.textContent = "see more"; el.appendChild(s);
  }
  function update() {
    var t = ta.value, n = Array.from(t).length, ln = t ? t.split("\n").length : 0;
    cnt.textContent = n.toLocaleString("en-IN"); lines.textContent = ln;
    limRows.forEach(function (r) {
      var pct = Math.min(100, n / r.max * 100); r.i.style.width = pct + "%";
      r.row.className = "limit" + (n > r.max ? " over" : (n > r.max * 0.9 ? " near" : ""));
      r.b.textContent = n.toLocaleString("en-IN") + " / " + r.max.toLocaleString("en-IN");
    });
    preview(pd, t, 210); preview(pm, t, 140);
    copyBtn.disabled = !t;
  }
  ta.addEventListener("input", update);
  $("#f-clear").addEventListener("click", function () { ta.value = ""; update(); ta.focus(); });
  copyBtn.addEventListener("click", function () {
    var ok = function () { msg.textContent = "Copied. Paste it into LinkedIn."; msg.className = "qr-msg"; };
    var fail = function () { ta.select(); msg.textContent = "Select the text and copy it by hand."; msg.className = "qr-msg err"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(ok, fail); else fail();
  });
  update();
})();
