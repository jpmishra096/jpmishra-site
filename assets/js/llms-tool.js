/* llms.txt generator and checker. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  if (!doc.getElementById("l-out")) return;
  function $(s) { return doc.querySelector(s); }
  function lines(v) { return (v || "").split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  var URLRE = /^https?:\/\/\S+\.\S+$/;

  var g = { name: $("#l-name"), sum: $("#l-summary"), det: $("#l-details"), sec: $("#l-sections"), opt: $("#l-optional"), out: $("#l-out"), copy: $("#l-copy"), dl: $("#l-dl"), notes: $("#l-notes"), msg: $("#l-msg") };

  function entry(line, problems) {
    var parts = line.split("|").map(function (x) { return x.trim(); });
    var title, url, note;
    if (parts.length === 1 && URLRE.test(parts[0])) { url = parts[0]; title = parts[0].replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""); }
    else { title = parts[0]; url = parts[1]; note = parts[2]; }
    if (!url || !URLRE.test(url)) { problems.push("'" + line.slice(0, 50) + "' needs a full address. Use: Title | https://example.com/page | short note"); return null; }
    return "- [" + title.replace(/[\[\]]/g, "") + "](" + url + ")" + (note ? ": " + note : "");
  }
  // sections box: a line starting with "## " opens a new section, other lines are entries
  function section(text, fallbackTitle, problems) {
    var blocks = [], cur = null;
    lines(text).forEach(function (l) {
      var h = l.match(/^#{1,3}\s*(.+)$/);
      if (h) { cur = { title: h[1].trim(), items: [] }; blocks.push(cur); return; }
      if (!cur) { cur = { title: fallbackTitle, items: [] }; blocks.push(cur); }
      var e = entry(l, problems); if (e) cur.items.push(e);
    });
    return blocks.filter(function (b) { return b.items.length; });
  }
  function build() {
    var problems = [], name = g.name.value.trim(), out = [];
    if (!name) problems.push("Add the name of your site or business.");
    out.push("# " + (name || "Your site name"));
    var sum = g.sum.value.trim().replace(/\s*\n\s*/g, " ");
    if (sum) { out.push(""); out.push("> " + sum); } else problems.push("Add a one or two sentence summary. It is the part AI tools read first.");
    var det = g.det.value.trim();
    if (det) { out.push(""); out.push(det.replace(/^#+\s*/gm, "")); }
    var main = section(g.sec.value, "Key pages", problems), opt = section(g.opt.value, "Optional", problems);
    if (!main.length) problems.push("Add at least one page, one per line: Title | https://example.com/page | short note");
    main.forEach(function (b) { out.push(""); out.push("## " + b.title); b.items.forEach(function (i) { out.push(i); }); });
    var optItems = []; opt.forEach(function (b) { optItems = optItems.concat(b.items); });
    if (optItems.length) { out.push(""); out.push("## Optional"); optItems.forEach(function (i) { out.push(i); }); }
    var text = out.join("\n") + "\n";
    g.out.value = text; g.copy.disabled = !!problems.length && !main.length; g.dl.disabled = g.copy.disabled;
    var notes = problems.length ? problems : ["Looks good. Save it as llms.txt in the root of your site, so it opens at yourdomain.com/llms.txt.", "Google has said Search does not use llms.txt, and no AI company has promised to. Treat this file as a harmless, tidy summary for tools that do read it, not as a ranking tool."];
    g.notes.textContent = ""; g.notes.className = "u-notes" + (problems.length ? " err" : "");
    notes.forEach(function (t) { var li = doc.createElement("li"); li.textContent = t; g.notes.appendChild(li); });
  }
  [g.name, g.sum, g.det, g.sec, g.opt].forEach(function (el) { el.addEventListener("input", build); });
  g.copy.addEventListener("click", function () {
    var ok = function () { g.msg.textContent = "Copied. Save it as llms.txt in the root folder of your site."; g.msg.className = "qr-msg"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(g.out.value).then(ok, function () { g.out.select(); g.msg.textContent = "Select the text and copy it by hand."; g.msg.className = "qr-msg err"; });
    else { g.out.select(); g.msg.textContent = "Select the text and copy it by hand."; g.msg.className = "qr-msg err"; }
  });
  g.dl.addEventListener("click", function () {
    var a = doc.createElement("a"); a.href = URL.createObjectURL(new Blob([g.out.value], { type: "text/plain;charset=utf-8" })); a.download = "llms.txt";
    doc.body.appendChild(a); a.click(); doc.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $("#l-example").addEventListener("click", function () {
    g.name.value = "Example Studio";
    g.sum.value = "Example Studio is a small design studio in Bhubaneswar that builds websites and brand identities for local businesses.";
    g.det.value = "We work with small teams. Prices are listed on the pricing page.";
    g.sec.value = "## Services\nWeb design | https://example.com/services/web-design/ | Custom websites, from 5 pages\nBrand identity | https://example.com/services/brand/ | Logo and style guide\n## About\nAbout us | https://example.com/about/ | Who we are and how we work\nContact | https://example.com/contact/";
    g.opt.value = "Blog | https://example.com/blog/ | Articles and case studies";
    build();
  });

  /* ---------- checker ---------- */
  var c = { txt: $("#lc-text"), list: $("#lc-list"), sum: $("#lc-sum") };
  function check() {
    var raw = c.txt.value; c.list.textContent = "";
    function add(cls, t) { var li = doc.createElement("li"); li.textContent = t; if (cls) li.className = cls; c.list.appendChild(li); }
    if (!raw.trim()) { c.sum.textContent = "Paste your llms.txt above to check it."; c.sum.className = "verdict"; return; }
    var L = raw.replace(/^﻿/, "").split(/\r?\n/), errs = 0, warns = 0, goods = 0;
    var first = L.findIndex(function (l) { return l.trim() !== ""; });
    if (first > -1 && /^#\s+\S/.test(L[first]) && !/^##/.test(L[first])) { add("good", "Starts with a single # title: " + L[first].replace(/^#\s+/, "").slice(0, 60)); goods++; }
    else { add("bad", "The first line should be a # title with the site name."); errs++; }
    var h1 = L.filter(function (l) { return /^#\s/.test(l); }).length; if (h1 > 1) { add("warn", "There is more than one # title. The format allows only one, at the top."); warns++; }
    var q = L.findIndex(function (l) { return /^>\s*\S/.test(l); });
    if (q > -1) { add("good", "Has a > summary line."); goods++; if (q - first > 3) { add("warn", "The summary usually comes straight after the title."); warns++; } }
    else { add("warn", "No > summary line. The format recommends a short summary under the title."); warns++; }
    var sections = L.filter(function (l) { return /^##\s+\S/.test(l); });
    if (sections.length) { add("good", sections.length + " section" + (sections.length > 1 ? "s" : "") + " with ## headings."); goods++; } else { add("bad", "No ## sections found. Group your links under ## headings."); errs++; }
    var links = [], bad = 0, seen = {}, dup = 0, rel = 0;
    L.forEach(function (l, i) {
      if (!/^\s*[-*]\s/.test(l)) return;
      var m = l.match(/^\s*[-*]\s+\[([^\]]+)\]\(([^)\s]+)\)\s*(?::\s*(.*))?$/);
      if (!m) { bad++; add("bad", "Line " + (i + 1) + " is not in the form - [Title](https://url): note"); errs++; return; }
      links.push(m);
      if (!/^https?:\/\//.test(m[2])) { rel++; add("warn", "Line " + (i + 1) + ": use a full https:// address, not a relative link."); warns++; }
      if (seen[m[2]]) { dup++; } seen[m[2]] = 1;
    });
    if (links.length) { add("good", links.length + " link" + (links.length > 1 ? "s" : "") + " in the right format."); goods++; } else if (!bad) { add("bad", "No links found. List pages as - [Title](https://url): note"); errs++; }
    if (dup) { add("warn", dup + " link" + (dup > 1 ? "s are" : " is") + " listed more than once."); warns++; }
    var nonote = links.filter(function (m) { return !m[3]; }).length;
    if (links.length && nonote > links.length / 2) { add("warn", "Most links have no note. A few words about each page help tools choose the right one."); warns++; }
    if (links.length > 60) { add("warn", "More than 60 links. Keep the file short and list your most useful pages."); warns++; }
    if (/<\s*(html|head|body|script)\b/i.test(raw)) { add("bad", "This looks like HTML. llms.txt is plain Markdown text."); errs++; }
    c.sum.className = "verdict " + (errs ? "no" : "ok");
    c.sum.textContent = errs ? errs + " problem" + (errs > 1 ? "s" : "") + " to fix" + (warns ? " and " + warns + " suggestion" + (warns > 1 ? "s" : "") : "") + "." : (warns ? "Valid structure, with " + warns + " suggestion" + (warns > 1 ? "s" : "") + "." : "Valid structure. No problems found.");
  }
  c.txt.addEventListener("input", check);
  $("#lc-clear").addEventListener("click", function () { c.txt.value = ""; check(); });
  build(); check();
})();
