/* Free word counter. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  function $(s) { return doc.querySelector(s); }
  var box = $("#w-text");
  if (!box) return;

  var WORD = /[\p{L}\p{N}\p{M}]+(?:['’\-][\p{L}\p{N}\p{M}]+)*/gu;
  var STOP = "a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not of off on once only or other our out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your".split(" ");
  var LIMITS = [["X (Twitter) post", 280], ["Google Ads headline", 30], ["Google Ads description", 90], ["Meta title (about)", 60], ["Meta description (about)", 160], ["SMS (one message, plain text)", 160], ["Instagram caption", 2200], ["LinkedIn post", 3000]];

  var limitsBox = $("#w-limits");
  LIMITS.forEach(function (l) {
    var row = doc.createElement("div"); row.className = "limit";
    var name = doc.createElement("span"); name.textContent = l[0];
    var bar = doc.createElement("div"); bar.className = "bar"; bar.appendChild(doc.createElement("i"));
    var val = doc.createElement("b"); val.textContent = "0 / " + l[1];
    row.appendChild(name); row.appendChild(bar); row.appendChild(val); limitsBox.appendChild(row);
    l.push(bar.firstChild, val, row);
  });

  function fmtTime(mins) {
    var s = Math.round(mins * 60);
    if (s < 1) return "0 sec";
    if (s < 60) return s + " sec";
    var m = Math.floor(s / 60), r = s % 60;
    return m + " min" + (r ? " " + r + " sec" : "");
  }
  function num(n) { return n.toLocaleString("en-IN"); }
  function set(id, v) { $(id).textContent = v; }

  function update() {
    var t = box.value, words = t.match(WORD) || [];
    var chars = Array.from(t).length, noSpace = Array.from(t.replace(/\s/g, "")).length;
    var sentences = (t.replace(/\s+$/, "").match(/[^.!?…।]+[.!?…।]*/g) || []).filter(function (x) { return /[\p{L}\p{N}]/u.test(x); }).length;
    var paras = t.split(/\n\s*\n/).filter(function (x) { return /\S/.test(x); }).length;
    var lines = t ? t.split(/\r\n|\r|\n/).length : 0;
    var lower = words.map(function (x) { return x.toLowerCase(); });
    var uniq = {}; lower.forEach(function (x) { uniq[x] = (uniq[x] || 0) + 1; });
    var uniqCount = Object.keys(uniq).length;
    var totalLen = words.reduce(function (a, x) { return a + Array.from(x).length; }, 0);
    var longest = words.reduce(function (a, x) { return Array.from(x).length > Array.from(a).length ? x : a; }, "");

    set("#w-words", num(words.length)); set("#w-chars", num(chars)); set("#w-nospace", num(noSpace));
    set("#w-sent", num(sentences)); set("#w-para", num(paras)); set("#w-lines", num(lines));
    set("#w-read", fmtTime(words.length / 225)); set("#w-speak", fmtTime(words.length / 130));
    set("#w-uniq", num(uniqCount)); set("#w-avg", words.length ? (totalLen / words.length).toFixed(1) : "0");
    set("#w-long", longest || "-");

    var kw = Object.keys(uniq).filter(function (k) { return Array.from(k).length > 2 && STOP.indexOf(k) < 0 && !/^\d+$/.test(k); })
      .sort(function (a, b) { return uniq[b] - uniq[a] || (a < b ? -1 : 1); }).slice(0, 8);
    var list = $("#w-kw"); list.textContent = "";
    if (!kw.length) { var e = doc.createElement("li"); e.className = "none"; e.textContent = "Type or paste some text to see your most-used words."; list.appendChild(e); }
    kw.forEach(function (k) {
      var li = doc.createElement("li"), a = doc.createElement("span"), b = doc.createElement("b");
      a.textContent = k; b.textContent = uniq[k] + "  (" + (uniq[k] / words.length * 100).toFixed(1) + "%)";
      li.appendChild(a); li.appendChild(b); list.appendChild(li);
    });

    LIMITS.forEach(function (l) {
      var pct = Math.min(100, chars / l[1] * 100);
      l[2].style.width = pct + "%";
      l[3].textContent = num(chars) + " / " + num(l[1]);
      l[4].className = "limit" + (chars > l[1] ? " over" : chars > l[1] * 0.9 ? " near" : "");
    });
  }

  $("#w-clear").addEventListener("click", function () { box.value = ""; update(); box.focus(); });
  $("#w-copy").addEventListener("click", function () {
    var msg = $("#w-msg");
    function ok() { msg.textContent = "Text copied."; }
    function fail() { box.focus(); box.select(); msg.textContent = "Press Ctrl+C (or Cmd+C) to copy."; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(box.value).then(ok, fail);
    else { try { box.focus(); box.select(); doc.execCommand("copy") ? ok() : fail(); } catch (e) { fail(); } }
  });
  $("#w-case").addEventListener("change", function () {
    var v = this.value, t = box.value;
    if (v === "upper") t = t.toUpperCase();
    else if (v === "lower") t = t.toLowerCase();
    else if (v === "sentence") t = t.toLowerCase().replace(/(^\s*|[.!?।]\s+)(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); });
    else if (v === "title") t = t.toLowerCase().replace(/(^|\s)(\p{L})/gu, function (m, a, b) { return a + b.toUpperCase(); });
    else if (v === "spaces") t = t.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/^\s+|\s+$/g, "");
    box.value = t; this.value = ""; update();
  });
  box.addEventListener("input", update);
  update();
})();
