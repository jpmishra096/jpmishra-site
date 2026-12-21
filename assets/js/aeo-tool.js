/* AEO and GEO page checker. Reads pasted HTML or text in the browser only: nothing is fetched, sent or stored. */
(function () {
  "use strict";
  var doc = document, ta = doc.getElementById("a-input");
  if (!ta) return;
  function $(s) { return doc.getElementById(s); }
  var sumEl = $("a-sum"), listEl = $("a-list"), runBtn = $("a-run");
  var QW = /^(what|how|why|when|where|which|who|whom|whose|can|could|does|do|did|is|are|was|were|should|will|would|may)\b/i;

  function words(t) { return (t.match(/[A-Za-z0-9À-ɏऀ-ॿ଀-୿]+(?:['’-][A-Za-z0-9]+)*/g) || []).length; }
  function norm(t) { return (t || "").replace(/\s+/g, " ").trim(); }
  function sentences(t) { return norm(t).split(/(?<=[.!?])\s+(?=[A-Z0-9"'‘“])/).filter(function (s) { return words(s) > 0; }); }
  function walkLd(x, out) {
    if (Array.isArray(x)) { x.forEach(function (i) { walkLd(i, out); }); return; }
    if (x && typeof x === "object") { if (x["@type"]) out.push(x); Object.keys(x).forEach(function (k) { if (typeof x[k] === "object") walkLd(x[k], out); }); }
  }
  function topLd(x, out) {
    if (Array.isArray(x)) { x.forEach(function (i) { topLd(i, out); }); return; }
    if (x && typeof x === "object") { if (Array.isArray(x["@graph"])) topLd(x["@graph"], out); else if (x["@type"]) out.push(x); }
  }
  function types(n) { var t = n["@type"]; return Array.isArray(t) ? t : [t]; }

  function checkHtml(html) {
    var R = [], d = new DOMParser().parseFromString(html, "text/html");
    function add(g, s, t, x) { R.push({ g: g, s: s, t: t, d: x }); }
    var body = d.body, clone = body.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll("script,style,noscript,template,nav,footer,header"), function (n) { n.remove(); });
    var main = d.querySelector("main, article, [role=main]"), scope = main || body;
    var text = norm(scope.cloneNode(true).textContent || ""), tclone = norm(clone.textContent || "");
    var wc = words(main ? norm(main.textContent) : tclone);

    // Access
    var rm = Array.prototype.map.call(d.querySelectorAll('meta[name="robots" i],meta[name="googlebot" i]'), function (m) { return (m.getAttribute("content") || "").toLowerCase(); }).join(",");
    if (/noindex|none/.test(rm)) add("Access", "fail", "Page is set to noindex", "The robots meta tag says " + rm + ". Search engines are told not to show this page, so it cannot be cited from search.");
    else add("Access", "pass", "No noindex tag", "Nothing in the robots meta tag stops the page being indexed.");
    if (/nosnippet|max-snippet\s*:\s*0/.test(rm)) add("Access", "fail", "Snippets are blocked", "Google says nosnippet and max-snippet:0 stop your text being used in search results and AI features. Remove them if you want to be quoted.");
    else add("Access", "pass", "Snippets are allowed", "No nosnippet or max-snippet:0 found in the robots meta tag.");
    if (d.querySelector("[data-nosnippet]")) add("Access", "warn", "Some text is marked data-nosnippet", "That text will not be used in snippets. Check it is not your main answer.");
    var can = d.querySelector('link[rel="canonical"]');
    if (!can) add("Access", "warn", "No canonical link", "Add a canonical link so search engines know which address is the main one.");
    else if (!/^https?:\/\//.test(can.getAttribute("href") || "")) add("Access", "warn", "Canonical is not a full address", "Use the full https:// address.");
    else add("Access", "pass", "Canonical link present", can.getAttribute("href"));
    if (!d.documentElement.getAttribute("lang")) add("Access", "warn", "No language set", "Add a lang attribute to the html tag, for example lang=\"en\".");
    var scripts = d.querySelectorAll("script[src]").length;
    if (wc < 100 && scripts > 2) add("Access", "warn", "Little text in the HTML", "Only about " + wc + " words are in the HTML, and the page loads " + scripts + " scripts. If the content is built by JavaScript, crawlers that do not run it may see an empty page. Check with View Source.");
    else add("Access", "pass", "Text is in the HTML", "About " + wc + " words can be read without running scripts.");

    // Title and description
    var title = norm((d.querySelector("title") || {}).textContent), md = d.querySelector('meta[name="description" i]'), mdt = md ? norm(md.getAttribute("content")) : "";
    if (!title) add("Page basics", "fail", "No title", "Add a title tag that says what the page is about.");
    else add("Page basics", title.length > 70 || title.length < 15 ? "warn" : "pass", "Title: " + title.length + " characters", title.length > 70 ? "Long titles are often cut in results. Aim for about 60 characters." : (title.length < 15 ? "Very short. Say what the page is about: " + title : title));
    if (!mdt) add("Page basics", "warn", "No meta description", "Not required, but it is often used as the summary line in results.");
    else add("Page basics", "pass", "Meta description: " + mdt.length + " characters", mdt);

    // Structure
    var h1s = d.querySelectorAll("h1");
    if (h1s.length === 1) add("Structure", "pass", "One H1", norm(h1s[0].textContent));
    else if (!h1s.length) add("Structure", "fail", "No H1", "Add one H1 that states the topic of the page.");
    else add("Structure", "warn", h1s.length + " H1 headings", "Use one H1 for the main topic and H2s for the sections.");
    var hs = Array.prototype.slice.call(scope.querySelectorAll("h1,h2,h3,h4,h5,h6")), skip = 0, prev = 0;
    hs.forEach(function (h) { var l = +h.tagName.charAt(1); if (prev && l > prev + 1) skip++; prev = l; });
    if (skip) add("Structure", "warn", "Heading levels skip", skip + " time" + (skip > 1 ? "s" : "") + " a heading jumps down more than one level, for example H2 to H4.");
    else if (hs.length > 1) add("Structure", "pass", "Heading levels are in order", hs.length + " headings found.");
    var h2 = scope.querySelectorAll("h2,h3").length;
    if (wc > 600 && h2 < 2) add("Structure", "warn", "Long page with few sections", "Over " + wc + " words but only " + h2 + " H2 or H3 headings. Sections make it easier to find and quote one answer.");
    var q = hs.filter(function (h) { var t = norm(h.textContent); return /\?\s*$/.test(t) || QW.test(t); });
    add("Structure", q.length ? "pass" : "info", q.length + " question-style heading" + (q.length === 1 ? "" : "s"), q.length ? "Headings that match the way people ask are easy to match with a question." : "Not every page needs them. Pages that answer questions often benefit from headings phrased as the question.");

    // Answer first
    var h1 = h1s[0], firstP = null;
    if (h1) { var n = h1; for (var i = 0; i < 400 && n; i++) { n = nextEl(n); if (n && n.tagName === "P" && words(n.textContent) > 4) { firstP = n; break; } if (n && n.querySelector && n.querySelector("p")) { var pp = n.querySelector("p"); if (words(pp.textContent) > 4) { firstP = pp; break; } } } }
    if (!firstP) firstP = scope.querySelector("p");
    if (firstP) { var fw = words(firstP.textContent); add("Answer first", fw >= 15 && fw <= 70 ? "pass" : "info", "Opening paragraph: " + fw + " words", fw >= 15 && fw <= 70 ? "A short, direct opening gives a clear passage to quote. Check it actually answers the main question: \"" + norm(firstP.textContent).slice(0, 110) + (norm(firstP.textContent).length > 110 ? "..." : "") + "\"" : (fw > 70 ? "This is long. Consider opening with a one or two sentence answer, then the detail." : "This is very short. Make sure it says something useful on its own.")); }
    var lists = scope.querySelectorAll("ul,ol").length, tables = scope.querySelectorAll("table").length;
    add("Answer first", lists + tables ? "pass" : "info", lists + " list" + (lists === 1 ? "" : "s") + " and " + tables + " table" + (tables === 1 ? "" : "s"), lists + tables ? "Lists and tables are easy to lift into an answer." : "Steps, options and comparisons are easier to read and quote as a list or table.");
    var ss = sentences(main ? main.textContent : tclone);
    if (ss.length > 4) { var avg = Math.round(ss.reduce(function (a, s) { return a + words(s); }, 0) / ss.length); add("Answer first", avg > 25 ? "warn" : "pass", "Average sentence: " + avg + " words", avg > 25 ? "Long sentences are harder to read and to quote. Aim for about 15 to 20." : "A comfortable length."); }
    add("Answer first", wc < 150 ? "warn" : "info", wc.toLocaleString("en-IN") + " words of main text", wc < 150 ? "This is very short. A page that answers a question fully usually needs more detail." : "Length alone does not decide anything. What matters is whether the page answers the question.");

    // Trust
    var ld = [], top = [], ldBad = 0;
    Array.prototype.forEach.call(d.querySelectorAll('script[type="application/ld+json"]'), function (s) { try { var j = JSON.parse(s.textContent); walkLd(j, ld); topLd(j, top); } catch (e) { ldBad++; } });
    var tnames = []; top.forEach(function (n) { types(n).forEach(function (t) { if (t && tnames.indexOf(t) < 0) tnames.push(t); }); });
    if (ldBad) add("Trust and structure", "fail", "Broken JSON-LD", ldBad + " JSON-LD block" + (ldBad > 1 ? "s do" : " does") + " not parse. Test it with the schema generator or the Schema Markup Validator.");
    if (tnames.length) add("Trust and structure", "pass", "Structured data: " + tnames.join(", "), "Structured data helps systems understand the page. It does not guarantee a richer listing.");
    else if (!ldBad) add("Trust and structure", "info", "No structured data", "Not required, but Article, Organization or Person markup helps describe who wrote and runs the page.");
    var hasAuthor = ld.some(function (n) { return n.author; }) || d.querySelector('meta[name="author" i],[rel="author"],[itemprop="author"],.author,.byline,[class*="byline"]');
    add("Trust and structure", hasAuthor ? "pass" : "warn", hasAuthor ? "Author is named" : "No author found", hasAuthor ? "A named author helps readers and systems judge who is behind the content." : "Add a visible byline, and match it in the markup if you can.");
    var hasDate = ld.some(function (n) { return n.datePublished || n.dateModified; }) || d.querySelector("time[datetime],meta[property='article:published_time'],meta[property='article:modified_time']");
    add("Trust and structure", hasDate ? "pass" : "warn", hasDate ? "Dates found" : "No publish or update date", hasDate ? "Dates show how current the page is. Make sure they match what readers see." : "Show a date on the page and in the markup, and update it when you change the content.");
    var faq = ld.filter(function (n) { return types(n).indexOf("FAQPage") > -1; });
    if (faq.length) {
      var qs = []; faq.forEach(function (n) { [].concat(n.mainEntity || []).forEach(function (e) { if (e && e.name) qs.push(norm(e.name).toLowerCase()); }); });
      var vis = text.toLowerCase(), missing = qs.filter(function (x) { return vis.indexOf(x) < 0; }).length;
      add("Trust and structure", missing ? "warn" : "pass", missing ? missing + " FAQ question" + (missing > 1 ? "s" : "") + " not visible on the page" : "FAQ markup matches the page", missing ? "Questions in the markup should also be visible on the page. Note that Google stopped showing FAQ rich results in May 2026." : "Google stopped showing FAQ rich results in May 2026, so this will not add a special listing, but it is accurate.");
    }
    var og = d.querySelector('meta[property="og:title"]') && d.querySelector('meta[property="og:description"]');
    add("Trust and structure", og ? "pass" : "info", og ? "Open Graph tags present" : "No Open Graph tags", og ? "Link previews on social sites will have a title and description." : "Add og:title and og:description so links to this page preview well.");
    var imgs = scope.querySelectorAll("img"), noalt = Array.prototype.filter.call(imgs, function (i) { return !i.hasAttribute("alt"); }).length;
    if (imgs.length) add("Trust and structure", noalt ? "warn" : "pass", noalt ? noalt + " of " + imgs.length + " images have no alt text" : "All " + imgs.length + " images have alt text", "Alt text describes images to people who cannot see them and to systems that read the page.");
    var ext = Array.prototype.filter.call(scope.querySelectorAll("a[href^='http']"), function (a) { try { return !can || new URL(a.href).host !== new URL(can.getAttribute("href")).host; } catch (e) { return true; } }).length;
    add("Trust and structure", "info", ext + " outbound link" + (ext === 1 ? "" : "s"), "Linking to the sources you rely on makes claims easier to check.");
    return R;
  }
  function nextEl(n) { if (n.firstElementChild && n !== null && n.tagName !== "P") { return n.firstElementChild; } while (n) { if (n.nextElementSibling) return n.nextElementSibling; n = n.parentElement; } return null; }

  function checkText(t) {
    var R = [], wc = words(t), ss = sentences(t), paras = t.split(/\n\s*\n/).filter(function (p) { return p.trim(); });
    var lines = t.split("\n").map(norm).filter(Boolean), qh = lines.filter(function (l) { return l.length < 120 && (/\?$/.test(l) || QW.test(l)); });
    R.push({ g: "Text only", s: "info", t: "This looks like plain text, not HTML", d: "Paste the page's HTML source (View Source in your browser) to check access, headings, markup and trust signals. The checks below read the text only." });
    R.push({ g: "Answer first", s: wc < 150 ? "warn" : "info", t: wc.toLocaleString("en-IN") + " words", d: wc < 150 ? "Very short for a page that answers a question in depth." : "Length alone does not decide anything." });
    if (paras.length) { var fw = words(paras[0]); R.push({ g: "Answer first", s: fw >= 15 && fw <= 70 ? "pass" : "info", t: "Opening paragraph: " + fw + " words", d: fw >= 15 && fw <= 70 ? "A short, direct opening is easy to quote." : (fw > 70 ? "Consider opening with a one or two sentence answer, then the detail." : "Make sure the opening says something useful on its own.") }); }
    if (ss.length > 4) { var avg = Math.round(ss.reduce(function (a, s) { return a + words(s); }, 0) / ss.length); R.push({ g: "Answer first", s: avg > 25 ? "warn" : "pass", t: "Average sentence: " + avg + " words", d: avg > 25 ? "Aim for about 15 to 20 words." : "A comfortable length." }); }
    R.push({ g: "Answer first", s: qh.length ? "pass" : "info", t: qh.length + " question-style line" + (qh.length === 1 ? "" : "s"), d: "Lines phrased as questions can work as headings that match how people ask." });
    return R;
  }

  function render(R) {
    listEl.textContent = "";
    var c = { pass: 0, warn: 0, fail: 0, info: 0 }; R.forEach(function (r) { c[r.s]++; });
    sumEl.className = "verdict " + (c.fail ? "no" : (c.warn ? "" : "ok"));
    sumEl.textContent = c.pass + " passed, " + c.warn + " to review, " + c.fail + " problem" + (c.fail === 1 ? "" : "s") + (c.info ? ", " + c.info + " for information" : "") + ".";
    var groups = []; R.forEach(function (r) { if (groups.indexOf(r.g) < 0) groups.push(r.g); });
    groups.forEach(function (g) {
      var h = doc.createElement("h3"); h.textContent = g; listEl.appendChild(h);
      var ul = doc.createElement("ul"); ul.className = "u-notes";
      R.filter(function (r) { return r.g === g; }).forEach(function (r) {
        var li = doc.createElement("li"); li.className = { pass: "good", warn: "warn", fail: "bad", info: "" }[r.s];
        var b = doc.createElement("strong"); b.textContent = { pass: "Pass: ", warn: "Review: ", fail: "Problem: ", info: "Note: " }[r.s] + r.t; li.appendChild(b);
        var p = doc.createElement("span"); p.className = "chk-d"; p.textContent = r.d; li.appendChild(p); ul.appendChild(li);
      });
      listEl.appendChild(ul);
    });
  }
  function run() {
    var v = ta.value;
    if (!v.trim()) { sumEl.className = "verdict"; sumEl.textContent = "Paste a page's HTML source or its text above, then press Check."; listEl.textContent = ""; return; }
    render(/<\s*(html|head|body|h1|h2|p|div|article|main|section)[\s>]/i.test(v) ? checkHtml(v) : checkText(v));
  }
  runBtn.addEventListener("click", run);
  $("a-clear").addEventListener("click", function () { ta.value = ""; run(); ta.focus(); });
  run();
})();
