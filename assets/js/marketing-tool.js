/* Marketing metrics calculator. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document, form = doc.getElementById("m-form");
  if (!form) return;
  function $(s) { return doc.getElementById(s); }
  var sel = $("m-mode"), box = $("m-fields"), cur = $("m-cur"), resEl = $("m-res"), workEl = $("m-work"), noteEl = $("m-note"), copyBtn = $("m-copy"), msg = $("m-msg"), kindEl = $("m-kind");

  // f: [key, label, example]; money: fields that are currency
  var M = {
    ctr:   { n: "CTR (click-through rate)", f: [["a", "Clicks", "420"], ["b", "Impressions", "28,000"]], money: [], note: "Share of people who saw your ad or listing and clicked.", calc: function (v) { return pct(v.a / v.b * 100, "Clicks ÷ Impressions × 100", v); }, need: "b" },
    cpc:   { n: "CPC (cost per click)", f: [["a", "Ad spend", "15,000"], ["b", "Clicks", "420"]], money: ["a"], note: "What you pay on average for each click.", calc: function (v) { return cash(v.a / v.b, "Spend ÷ Clicks"); }, need: "b" },
    cpm:   { n: "CPM (cost per 1,000 impressions)", f: [["a", "Ad spend", "15,000"], ["b", "Impressions", "280,000"]], money: ["a"], note: "What you pay for every thousand times your ad is shown.", calc: function (v) { return cash(v.a / v.b * 1000, "Spend ÷ Impressions × 1,000"); }, need: "b" },
    cpl:   { n: "CPL (cost per lead)", f: [["a", "Ad spend", "50,000"], ["b", "Leads", "125"]], money: ["a"], note: "What each enquiry or sign-up costs you.", calc: function (v) { return cash(v.a / v.b, "Spend ÷ Leads"); }, need: "b" },
    cpa:   { n: "CPA (cost per action or sale)", f: [["a", "Ad spend", "50,000"], ["b", "Conversions", "40"]], money: ["a"], note: "What each purchase, booking or other goal completion costs.", calc: function (v) { return cash(v.a / v.b, "Spend ÷ Conversions"); }, need: "b" },
    cvr:   { n: "Conversion rate", f: [["a", "Conversions", "40"], ["b", "Visitors or clicks", "1,250"]], money: [], note: "Share of visitors who completed the goal.", calc: function (v) { return pct(v.a / v.b * 100, "Conversions ÷ Visitors × 100", v); }, need: "b" },
    er:    { n: "Engagement rate", f: [["a", "Engagements (likes, comments, shares, clicks)", "640"], ["b", "Reach or impressions", "18,000"]], money: [], note: "Engagements as a share of reach. Platforms define engagement differently, so compare like with like.", calc: function (v) { return pct(v.a / v.b * 100, "Engagements ÷ Reach × 100", v); }, need: "b" },
    roas:  { n: "ROAS (return on ad spend)", f: [["a", "Revenue from the ads", "2,40,000"], ["b", "Ad spend", "60,000"]], money: ["a", "b"], note: "Revenue earned for every 1 spent. ROAS ignores your costs of making the product.", calc: function (v) { var r = v.a / v.b; return { big: nf2.format(r) + "x", work: "Revenue ÷ Ad spend = " + money(v.a) + " ÷ " + money(v.b), note: "Every " + money(1) + " of ad spend brought back " + money(r) + " in revenue." }; }, need: "b" },
    roi:   { n: "ROI (return on investment)", f: [["a", "Revenue or gain", "2,40,000"], ["b", "Total cost", "1,50,000"]], money: ["a", "b"], note: "Profit as a share of what you spent. Include every cost, not only ad spend.", calc: function (v) { return pct((v.a - v.b) / v.b * 100, "(Gain − Cost) ÷ Cost × 100", v, "Profit of " + money(v.a - v.b) + " on a cost of " + money(v.b) + "."); }, need: "b" },
    cac:   { n: "CAC (cost to win a new buyer)", f: [["a", "Sales and marketing spend", "3,00,000"], ["b", "New buyers won", "60"]], money: ["a"], note: "Total spend to win one new buyer. Include salaries and tools, not only ads.", calc: function (v) { return cash(v.a / v.b, "Spend ÷ New buyers"); }, need: "b" },
    be:    { n: "Break-even ROAS", f: [["a", "Profit margin before ads (%)", "35"]], money: [], note: "The lowest ROAS at which ads pay for themselves, before other overheads.", calc: function (v) { if (v.a <= 0 || v.a > 100) return { err: "Margin must be above 0 and up to 100." }; return { big: nf2.format(100 / v.a) + "x", work: "100 ÷ Margin % = 100 ÷ " + nf2.format(v.a), note: "Below this ROAS you lose money on each sale, even though the ads bring revenue." }; } },
    sales: { n: "Revenue per visitor", f: [["a", "Revenue", "2,40,000"], ["b", "Visitors", "9,000"]], money: ["a"], note: "Average revenue each visitor brings.", calc: function (v) { return cash(v.a / v.b, "Revenue ÷ Visitors"); }, need: "b" }
  };
  var nf2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  function sym() { return cur.value; }
  function money(x) { return sym() + nf2.format(x); }
  function cash(x, w) { return { big: money(x), work: w, note: "" }; }
  function pct(x, w, v, note) { return { big: nf2.format(x) + "%", work: w, note: note || "" }; }
  function parse(s) { s = String(s || "").replace(/[\s,]/g, "").replace(/[₹$€£%]/g, "").replace(/[−–]/g, "-"); if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN; return parseFloat(s); }

  Object.keys(M).forEach(function (k) { var o = doc.createElement("option"); o.value = k; o.textContent = M[k].n; sel.appendChild(o); });
  var pre = new URLSearchParams(location.search).get("metric"); if (pre && M[pre]) sel.value = pre; else sel.value = "roas";
  var inputs = {}, last = "";
  function build() {
    var m = M[sel.value]; box.textContent = ""; inputs = {}; kindEl.textContent = m.note;
    m.f.forEach(function (f) {
      var w = doc.createElement("div"); w.className = "field"; var l = doc.createElement("label"); l.setAttribute("for", "m-" + f[0]); l.textContent = f[1];
      var i = doc.createElement("input"); i.id = "m-" + f[0]; i.type = "text"; i.setAttribute("inputmode", "decimal"); i.autocomplete = "off"; i.maxLength = 30; i.setAttribute("placeholder", "e.g. " + f[2]); i.addEventListener("input", calc);
      w.appendChild(l); w.appendChild(i); box.appendChild(w); inputs[f[0]] = i;
    });
    cur.parentNode.hidden = !m.money.length && sel.value !== "sales";
    calc();
  }
  function show(big, work, note) { resEl.textContent = big; workEl.textContent = work || ""; noteEl.textContent = note || ""; last = big ? big + (work ? "  (" + work + ")" : "") : ""; copyBtn.disabled = !big; }
  function calc() {
    var m = M[sel.value], v = {}, any = false, miss = false;
    Object.keys(inputs).forEach(function (k) { var r = inputs[k].value.trim(); if (r) any = true; v[k] = parse(r); if (isNaN(v[k])) miss = true; });
    msg.textContent = ""; msg.className = "qr-msg";
    if (!any) return show("", "", "Fill in the numbers above and the answer appears here.");
    if (miss) return show("", "", "Enter numbers only. Commas are fine, for example 2,40,000.");
    if (m.need && v[m.need] === 0) return show("", "", "The second number cannot be zero.");
    if (Object.keys(v).some(function (k) { return v[k] < 0; }) && sel.value !== "roi") return show("", "", "Use numbers of zero or more.");
    var r = m.calc(v); if (r.err) return show("", "", r.err);
    show(r.big, r.work, r.note || "");
  }
  sel.addEventListener("change", build); cur.addEventListener("change", calc);
  $("m-clear").addEventListener("click", function () { Object.keys(inputs).forEach(function (k) { inputs[k].value = ""; }); calc(); });
  copyBtn.addEventListener("click", function () {
    var ok = function () { msg.textContent = "Copied."; msg.className = "qr-msg"; }, fail = function () { msg.textContent = "Select the result and copy it by hand."; msg.className = "qr-msg err"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(last).then(ok, fail); else fail();
  });
  build();
})();
