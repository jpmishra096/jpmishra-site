/* Percentage and growth calculator. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  var form = doc.getElementById("p-form");
  if (!form) return;
  function $(s) { return doc.querySelector(s); }

  var MODES = {
    "of":      { name: "What is X% of Y?", f: [["a", "Percentage (X)", "15", "%"], ["b", "Number (Y)", "2,500", ""]] },
    "is":      { name: "X is what percent of Y?", f: [["a", "Part (X)", "45", ""], ["b", "Whole (Y)", "300", ""]] },
    "change":  { name: "Percentage increase or decrease from A to B", f: [["a", "Old value (A)", "80", ""], ["b", "New value (B)", "100", ""]] },
    "diff":    { name: "Percentage difference between A and B", f: [["a", "First value (A)", "80", ""], ["b", "Second value (B)", "100", ""]] },
    "inc":     { name: "Increase a number by a percentage", f: [["a", "Number", "2,000", ""], ["b", "Increase by", "18", "%"]] },
    "dec":     { name: "Decrease a number by a percentage", f: [["a", "Number", "2,000", ""], ["b", "Decrease by", "20", "%"]] },
    "orig-inc": { name: "Find the original number before a percentage was added", f: [["a", "Final number", "2,360", ""], ["b", "Percentage that was added", "18", "%"]] },
    "orig-dec": { name: "Find the original number before a percentage was taken off", f: [["a", "Final number", "1,600", ""], ["b", "Percentage that was taken off", "20", "%"]] },
    "yoy":     { name: "Growth rate between two periods (YoY, QoQ, MoM)", f: [["a", "Earlier period value", "12,000", ""], ["b", "Later period value", "15,000", ""]], period: true },
    "cagr":    { name: "CAGR (compound annual growth rate)", f: [["a", "Starting value", "100,000", ""], ["b", "Ending value", "250,000", ""], ["c", "Number of years", "5", ""]] },
    "future":  { name: "Future value at a steady yearly growth rate", f: [["a", "Starting value", "100,000", ""], ["b", "Growth rate per year", "12", "%"], ["c", "Number of years", "5", ""]] }
  };

  var allowed = (form.getAttribute("data-modes") || "change").split(",");
  var sel = $("#p-mode"), fieldsBox = $("#p-fields"), period = $("#p-period");
  allowed.forEach(function (m) {
    if (!MODES[m]) return;
    var o = doc.createElement("option"); o.value = m; o.textContent = MODES[m].name; sel.appendChild(o);
  });
  var start = form.getAttribute("data-default");
  if (start && MODES[start]) sel.value = start;

  var inputs = {};
  function build() {
    var m = MODES[sel.value];
    fieldsBox.textContent = "";
    inputs = {};
    m.f.forEach(function (f) {
      var wrap = doc.createElement("div"); wrap.className = "field";
      var lab = doc.createElement("label"); lab.setAttribute("for", "p-" + f[0]); lab.textContent = f[1] + (f[3] ? " (%)" : "");
      var inp = doc.createElement("input"); inp.id = "p-" + f[0]; inp.type = "text"; inp.setAttribute("inputmode", "decimal");
      inp.setAttribute("autocomplete", "off"); inp.setAttribute("placeholder", "e.g. " + f[2]); inp.maxLength = 30;
      inp.addEventListener("input", calc);
      wrap.appendChild(lab); wrap.appendChild(inp); fieldsBox.appendChild(wrap); inputs[f[0]] = inp;
    });
    period.parentNode.hidden = !m.period;
    calc();
  }

  function parse(s) {
    if (s == null) return NaN;
    s = String(s).replace(/[\s, ]/g, "").replace(/%$/, "").replace(/[−–]/g, "-");
    if (s === "" || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    return parseFloat(s);
  }
  var nf = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 });
  var nf2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  function n(v) { return nf.format(Math.abs(v) < 1e-9 ? 0 : v); }
  function p(v) { return nf2.format(Math.abs(v) < 1e-9 ? 0 : v) + "%"; }

  var resEl = $("#p-res"), workEl = $("#p-work"), noteEl = $("#p-note"), copyBtn = $("#p-copy"), msg = $("#p-msg");
  var lastText = "";
  function show(big, work, note) {
    resEl.textContent = big; workEl.textContent = work || ""; noteEl.textContent = note || "";
    lastText = big ? big + (work ? "  (" + work + ")" : "") : "";
    copyBtn.disabled = !big;
  }

  function calc() {
    var mode = sel.value, v = {}, any = false, miss = false;
    Object.keys(inputs).forEach(function (k) {
      var raw = inputs[k].value.trim(); if (raw) any = true;
      v[k] = parse(raw); if (isNaN(v[k])) miss = true;
    });
    msg.textContent = ""; msg.className = "qr-msg";
    if (!any) { show("", "", "Fill in the numbers above and the answer appears here."); return; }
    if (miss) { show("", "", "Enter numbers only. Commas are fine, for example 1,25,000."); return; }
    var a = v.a, b = v.b, c = v.c, r, w, note = "";
    switch (mode) {
      case "of": r = a / 100 * b; w = n(a) + "% of " + n(b) + " = " + n(a) + " ÷ 100 × " + n(b); show(n(r), w); return;
      case "is":
        if (b === 0) return show("", "", "The whole (Y) cannot be zero.");
        r = a / b * 100; show(p(r), n(a) + " ÷ " + n(b) + " × 100"); return;
      case "change":
        if (a === 0) return show("", "", "The old value cannot be zero, because a percentage change from zero is undefined.");
        r = (b - a) / Math.abs(a) * 100;
        note = r > 0 ? "That is an increase of " + n(b - a) + "." : r < 0 ? "That is a decrease of " + n(a - b) + "." : "There is no change.";
        show((r > 0 ? "+" : r < 0 ? "-" : "") + p(Math.abs(r)), "(" + n(b) + " - " + n(a) + ") ÷ " + n(Math.abs(a)) + " × 100", note); return;
      case "diff":
        if (a + b === 0) return show("", "", "The two values cannot add up to zero.");
        r = Math.abs(a - b) / ((a + b) / 2) * 100;
        show(p(Math.abs(r)), "|" + n(a) + " - " + n(b) + "| ÷ ((" + n(a) + " + " + n(b) + ") ÷ 2) × 100", "Percentage difference treats both numbers equally. Use percentage change when one value is the starting point."); return;
      case "inc": r = a * (1 + b / 100); show(n(r), n(a) + " × (1 + " + n(b) + " ÷ 100)", "The increase is " + n(r - a) + "."); return;
      case "dec": r = a * (1 - b / 100); show(n(r), n(a) + " × (1 - " + n(b) + " ÷ 100)", "The decrease is " + n(a - r) + "."); return;
      case "orig-inc":
        if (b <= -100) return show("", "", "The percentage must be above -100.");
        r = a / (1 + b / 100); show(n(r), n(a) + " ÷ (1 + " + n(b) + " ÷ 100)", "The added amount is " + n(a - r) + ". Useful for taking GST or a mark-up out of a price."); return;
      case "orig-dec":
        if (b >= 100) return show("", "", "The percentage must be below 100.");
        r = a / (1 - b / 100); show(n(r), n(a) + " ÷ (1 - " + n(b) + " ÷ 100)", "The amount taken off was " + n(r - a) + "."); return;
      case "yoy":
        if (a === 0) return show("", "", "The earlier value cannot be zero, because growth from zero is undefined.");
        r = (b - a) / Math.abs(a) * 100;
        var per = period.value, tag = { year: "YoY", quarter: "QoQ", month: "MoM", week: "WoW", day: "DoD" }[per] || "";
        show((r > 0 ? "+" : r < 0 ? "-" : "") + p(Math.abs(r)), tag + " growth = (" + n(b) + " - " + n(a) + ") ÷ " + n(Math.abs(a)) + " × 100", r < 0 ? "A negative number means the value fell." : ""); return;
      case "cagr":
        if (a <= 0 || b <= 0) return show("", "", "CAGR needs a starting and an ending value above zero.");
        if (c <= 0) return show("", "", "The number of years must be above zero.");
        r = (Math.pow(b / a, 1 / c) - 1) * 100;
        show(p(r), "(" + n(b) + " ÷ " + n(a) + ")^(1 ÷ " + n(c) + ") - 1", "Total growth over " + n(c) + " years is " + p((b / a - 1) * 100) + ", which is a smooth " + p(r) + " a year if it compounded evenly."); return;
      case "future":
        if (c < 0) return show("", "", "The number of years cannot be negative.");
        r = a * Math.pow(1 + b / 100, c);
        show(n(r), n(a) + " × (1 + " + n(b) + " ÷ 100)^" + n(c), "Total growth is " + p((r / a - 1) * 100) + " over " + n(c) + " years."); return;
    }
  }

  sel.addEventListener("change", build);
  period.addEventListener("change", calc);
  $("#p-clear").addEventListener("click", function () { Object.keys(inputs).forEach(function (k) { inputs[k].value = ""; }); calc(); });
  copyBtn.addEventListener("click", function () {
    if (!lastText) return;
    var done = function () { msg.textContent = "Copied."; msg.className = "qr-msg"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lastText).then(done, function () { msg.textContent = "Could not copy. Select the result and copy it by hand."; msg.className = "qr-msg err"; });
    else { msg.textContent = "Select the result and copy it by hand."; msg.className = "qr-msg err"; }
  });
  build();
})();
