/* Case converter. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document, ta = doc.getElementById("k-text");
  if (!ta) return;
  var msg = doc.getElementById("k-msg"), hist = [], words = doc.getElementById("k-words"), chars = doc.getElementById("k-chars"), undoBtn = doc.getElementById("k-undo");
  var SMALL = "a an the and but or for nor on at to from by of in with as vs via per".split(" ");

  function tokens(s) { // split into words for programming cases, splitting camelCase too
    return s.replace(/['\u2019]/g, "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[^A-Za-z0-9À-ɏऀ-ॿ଀-୿]+/).filter(Boolean);
  }
  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }
  function eachLine(s, fn) { return s.split("\n").map(fn).join("\n"); }
  var C = {
    upper: function (s) { return s.toUpperCase(); },
    lower: function (s) { return s.toLowerCase(); },
    sentence: function (s) {
      var t = s.toLowerCase().replace(/(^|[.!?]\s+|\n\s*)([a-zà-ɏ])/g, function (m, a, b) { return a + b.toUpperCase(); });
      return t.replace(/\bi\b(?=['’]|\s|[.,!?;:]|$)/g, "I");
    },
    title: function (s) {
      return eachLine(s, function (line) {
        var parts = line.split(/(\s+)/), idx = parts.map(function (p, i) { return /\S/.test(p) ? i : -1; }).filter(function (i) { return i > -1; }), first = idx[0], last = idx[idx.length - 1];
        return parts.map(function (p, i) {
          if (!/\S/.test(p)) return p;
          var low = p.toLowerCase();
          if (i !== first && i !== last && SMALL.indexOf(low.replace(/[^a-z]/g, "")) > -1) return low;
          return low.replace(/(^|[-–—\/(\["“‘])([a-zà-ɏ])/g, function (m, a, b) { return a + b.toUpperCase(); });
        }).join("");
      });
    },
    capitalize: function (s) { return s.toLowerCase().replace(/(^|[\s\-\/(\["“‘])([a-zà-ɏ])/g, function (m, a, b) { return a + b.toUpperCase(); }); },
    camel: function (s) { return eachLine(s, function (l) { var t = tokens(l); return t.map(function (w, i) { return i ? cap(w) : w.toLowerCase(); }).join(""); }); },
    pascal: function (s) { return eachLine(s, function (l) { return tokens(l).map(cap).join(""); }); },
    snake: function (s) { return eachLine(s, function (l) { return tokens(l).map(function (w) { return w.toLowerCase(); }).join("_"); }); },
    kebab: function (s) { return eachLine(s, function (l) { return tokens(l).map(function (w) { return w.toLowerCase(); }).join("-"); }); },
    constant: function (s) { return eachLine(s, function (l) { return tokens(l).map(function (w) { return w.toUpperCase(); }).join("_"); }); },
    dot: function (s) { return eachLine(s, function (l) { return tokens(l).map(function (w) { return w.toLowerCase(); }).join("."); }); },
    alternating: function (s) { var i = 0; return Array.from(s).map(function (c) { if (!/[A-Za-z]/.test(c)) return c; return (i++ % 2) ? c.toUpperCase() : c.toLowerCase(); }).join(""); },
    inverse: function (s) { return Array.from(s).map(function (c) { var u = c.toUpperCase(), l = c.toLowerCase(); return c === u && c !== l ? l : (c === l && c !== u ? u : c); }).join(""); },
    spaces: function (s) { return s.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim(); }
  };
  function stats() { var t = ta.value; chars.textContent = Array.from(t).length.toLocaleString("en-IN"); words.textContent = (t.match(/[A-Za-z0-9À-ɏऀ-ॿ଀-୿]+(?:['’-][A-Za-z0-9]+)*/g) || []).length.toLocaleString("en-IN"); undoBtn.disabled = !hist.length; }
  Array.prototype.forEach.call(doc.querySelectorAll("[data-case]"), function (b) {
    b.addEventListener("click", function () {
      if (!ta.value) { msg.textContent = "Type or paste some text first."; msg.className = "qr-msg err"; return; }
      hist.push(ta.value); if (hist.length > 30) hist.shift();
      ta.value = C[b.getAttribute("data-case")](ta.value); msg.textContent = ""; msg.className = "qr-msg"; stats();
    });
  });
  undoBtn.addEventListener("click", function () { if (hist.length) { ta.value = hist.pop(); stats(); } });
  doc.getElementById("k-clear").addEventListener("click", function () { hist = []; ta.value = ""; stats(); ta.focus(); });
  doc.getElementById("k-copy").addEventListener("click", function () {
    if (!ta.value) return;
    var ok = function () { msg.textContent = "Copied."; msg.className = "qr-msg"; }, fail = function () { ta.select(); msg.textContent = "Select the text and copy it by hand."; msg.className = "qr-msg err"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(ok, fail); else fail();
  });
  ta.addEventListener("input", stats); stats();
})();
