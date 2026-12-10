/* robots.txt generator and checker. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  if (!doc.getElementById("r-out")) return;
  function $(s) { return doc.querySelector(s); }
  function lines(v) { return (v || "").split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }

  var SEARCH_BOTS = ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"];
  var TRAIN_BOTS = ["GPTBot", "ClaudeBot", "Google-Extended", "Applebot-Extended", "CCBot"];

  /* ---------- generator ---------- */
  var gen = { def: $("#r-default"), dis: $("#r-disallow"), alw: $("#r-allow"), sm: $("#r-sitemap"), train: $("#r-train"), search: $("#r-search"), out: $("#r-out"), copy: $("#r-copy"), dl: $("#r-dl"), notes: $("#r-notes"), msg: $("#r-msg") };
  var PRESETS = {
    wordpress: { def: "allow", dis: "/wp-admin/\n/?s=\n/search/", alw: "/wp-admin/admin-ajax.php" },
    open: { def: "allow", dis: "", alw: "" },
    staging: { def: "block", dis: "", alw: "" }
  };

  function buildRobots() {
    var problems = [], out = [];
    var dis = lines(gen.dis.value), alw = lines(gen.alw.value), sms = lines(gen.sm.value);
    dis.concat(alw).forEach(function (p) { if (!/^[\/*]/.test(p)) problems.push("Path '" + p.slice(0, 40) + "' should start with / or *."); if (/\s/.test(p)) problems.push("Path '" + p.slice(0, 40) + "' has a space in it."); });
    sms.forEach(function (s) { if (!/^https?:\/\/\S+\.\S+/.test(s)) problems.push("Sitemap '" + s.slice(0, 50) + "' should be a full address starting with https://."); });
    out.push("User-agent: *");
    if (gen.def.value === "block") { out.push("Disallow: /"); alw.forEach(function (p) { out.push("Allow: " + p); }); }
    else {
      alw.forEach(function (p) { out.push("Allow: " + p); });
      if (dis.length) dis.forEach(function (p) { out.push("Disallow: " + p); }); else out.push("Disallow:");
    }
    function group(bots) { out.push(""); bots.forEach(function (b) { out.push("User-agent: " + b); }); out.push("Disallow: /"); }
    if (gen.train.checked) group(TRAIN_BOTS);
    if (gen.search.checked) group(SEARCH_BOTS);
    if (sms.length) { out.push(""); sms.forEach(function (s) { out.push("Sitemap: " + s); }); }
    var text = out.join("\n") + "\n";
    gen.out.value = text; gen.copy.disabled = false; gen.dl.disabled = false;

    var notes = [];
    if (gen.def.value === "block") notes.push("This blocks every compliant crawler from the whole site, including Google. Use it for staging or private sites only.");
    if (gen.search.checked) notes.push("Blocking the AI search bots means those assistants cannot fetch your pages to answer questions, so you are less likely to be cited by them.");
    if (!gen.search.checked && !gen.train.checked) notes.push("AI crawlers are not blocked. They follow the rules for all crawlers above.");
    if (gen.train.checked) notes.push("Google-Extended and Applebot-Extended are control tokens. They do not stop Google Search or Siri from showing your pages. They only opt your content out of AI training and some AI features.");
    notes.push("robots.txt asks crawlers to stay away. It does not hide pages, and a blocked page can still appear in search if other sites link to it. To keep a page out of search, leave it crawlable and use a noindex tag.");
    gen.notes.textContent = ""; gen.notes.className = "u-notes" + (problems.length ? " err" : "");
    (problems.length ? problems : notes).forEach(function (t) { var li = doc.createElement("li"); li.textContent = t; gen.notes.appendChild(li); });
    gen.problems = problems;
  }
  [gen.def, gen.dis, gen.alw, gen.sm, gen.train, gen.search].forEach(function (el) { el.addEventListener("input", buildRobots); el.addEventListener("change", buildRobots); });
  Array.prototype.forEach.call(doc.querySelectorAll("[data-preset]"), function (b) {
    b.addEventListener("click", function () { var p = PRESETS[b.getAttribute("data-preset")]; if (!p) return; gen.def.value = p.def; gen.dis.value = p.dis; gen.alw.value = p.alw; buildRobots(); });
  });
  gen.copy.addEventListener("click", function () {
    var ok = function () { gen.msg.textContent = "Copied. Save it as robots.txt in the root folder of your site."; gen.msg.className = "qr-msg"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(gen.out.value).then(ok, function () { gen.out.select(); gen.msg.textContent = "Select the text and copy it by hand."; gen.msg.className = "qr-msg err"; });
    else { gen.out.select(); gen.msg.textContent = "Select the text and copy it by hand."; gen.msg.className = "qr-msg err"; }
  });
  gen.dl.addEventListener("click", function () {
    var blob = new Blob([gen.out.value], { type: "text/plain;charset=utf-8" }), a = doc.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "robots.txt"; doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  /* ---------- checker ---------- */
  function parse(text) {
    var groups = [], cur = null, lastWasUA = false, sitemaps = [], warns = [];
    text.split(/\r?\n/).forEach(function (raw, i) {
      var line = raw.replace(/^﻿/, "").replace(/#.*/, "").trim();
      if (!line) return;
      var m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
      if (!m) { warns.push("Line " + (i + 1) + " is not a directive (no colon): " + raw.trim().slice(0, 50)); return; }
      var k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "user-agent") {
        if (!lastWasUA || !cur) { cur = { agents: [], rules: [], line: i + 1 }; groups.push(cur); }
        cur.agents.push(v.toLowerCase()); lastWasUA = true;
      } else if (k === "allow" || k === "disallow") {
        lastWasUA = false;
        if (!cur) { warns.push("Line " + (i + 1) + ": " + m[1] + " comes before any User-agent line, so crawlers ignore it."); return; }
        if (v && !/^[\/*]/.test(v)) warns.push("Line " + (i + 1) + ": path '" + v.slice(0, 40) + "' should start with / or *.");
        cur.rules.push({ type: k, path: v, line: i + 1 });
      } else if (k === "sitemap") { sitemaps.push(v); if (!/^https?:\/\//.test(v)) warns.push("Line " + (i + 1) + ": Sitemap should be a full https:// address."); }
      else if (k === "crawl-delay") { lastWasUA = false; warns.push("Line " + (i + 1) + ": Crawl-delay is ignored by Google. Some other crawlers honour it."); }
      else { lastWasUA = false; warns.push("Line " + (i + 1) + ": '" + m[1] + "' is not a directive that Google reads."); }
    });
    return { groups: groups, sitemaps: sitemaps, warns: warns };
  }
  function rx(pattern) {
    var end = /\$$/.test(pattern); if (end) pattern = pattern.slice(0, -1);
    var s = pattern.split("*").map(function (p) { return p.replace(/[.+?^${}()|[\]\\]/g, "\\$&"); }).join(".*");
    return new RegExp("^" + s + (end ? "$" : ""));
  }
  function pickGroups(groups, ua) {
    ua = ua.toLowerCase();
    var exact = groups.filter(function (g) { return g.agents.indexOf(ua) > -1; });
    if (exact.length) return { rules: [].concat.apply([], exact.map(function (g) { return g.rules; })), by: ua, used: ua };
    var star = groups.filter(function (g) { return g.agents.indexOf("*") > -1; });
    if (star.length) return { rules: [].concat.apply([], star.map(function (g) { return g.rules; })), by: "*", used: "*" };
    return { rules: [], by: null };
  }
  function decide(rules, path) {
    var best = null;
    rules.forEach(function (r) {
      if (r.path === "") return;
      var re; try { re = rx(r.path); } catch (e) { return; }
      if (!re.test(path)) return;
      var len = r.path.length;
      if (!best || len > best.len || (len === best.len && r.type === "allow" && best.type !== "allow")) best = { len: len, type: r.type, rule: r };
    });
    return best;
  }
  function toPath(u) {
    u = u.trim(); if (!u) return null;
    if (/^https?:\/\//i.test(u)) { try { var x = new URL(u); return x.pathname + x.search; } catch (e) { return null; } }
    if (u.charAt(0) !== "/") u = "/" + u;
    return u;
  }

  var c = { txt: $("#c-robots"), url: $("#c-url"), ua: $("#c-ua"), res: $("#c-res"), why: $("#c-why"), warn: $("#c-warn") };
  function check() {
    var parsed = parse(c.txt.value), path = toPath(c.url.value), ua = c.ua.value;
    c.warn.textContent = ""; c.why.textContent = "";
    parsed.warns.slice(0, 8).forEach(function (w) { var li = doc.createElement("li"); li.textContent = w; c.warn.appendChild(li); });
    c.warn.hidden = !parsed.warns.length;
    c.res.className = "verdict";
    if (!c.txt.value.trim()) { c.res.textContent = "Paste your robots.txt above to begin."; return; }
    if (!parsed.groups.length) { c.res.textContent = "No User-agent group found. Crawlers will treat everything as allowed."; return; }
    if (!path) { c.res.textContent = "Enter a page address or path to test, for example /blog/my-post/."; return; }
    var g = pickGroups(parsed.groups, ua), d = decide(g.rules, path);
    var allowed = !d || d.type === "allow";
    c.res.className = "verdict " + (allowed ? "ok" : "no");
    c.res.textContent = (allowed ? "Allowed" : "Blocked") + ": " + ua + " " + (allowed ? "can" : "cannot") + " crawl " + path;
    var li;
    li = doc.createElement("li");
    li.textContent = g.by === null ? "No group applies to " + ua + " (and there is no * group), so nothing is blocked." : (g.by === "*" ? "No group names " + ua + ", so the rules for * (all crawlers) apply." : "The group that names " + ua + " applies. Rules for * are ignored for this crawler.");
    c.why.appendChild(li);
    li = doc.createElement("li");
    li.textContent = d ? "Deciding rule, line " + d.rule.line + ": " + (d.type === "allow" ? "Allow" : "Disallow") + ": " + d.rule.path + ". The longest matching rule wins, and Allow wins a tie." : "No Allow or Disallow rule matches this path, so it is allowed by default.";
    c.why.appendChild(li);
    if (parsed.sitemaps.length) { li = doc.createElement("li"); li.textContent = "Sitemaps declared: " + parsed.sitemaps.length + "."; c.why.appendChild(li); }
  }
  [c.txt, c.url, c.ua].forEach(function (el) { el.addEventListener("input", check); el.addEventListener("change", check); });
  $("#c-clear").addEventListener("click", function () { c.txt.value = ""; c.url.value = ""; check(); });
  buildRobots(); check();
})();
