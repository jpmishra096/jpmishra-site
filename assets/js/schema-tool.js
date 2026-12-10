/* JSON-LD schema markup generator. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  var typeSel = doc.getElementById("s-type");
  if (!typeSel) return;
  function $(s) { return doc.querySelector(s); }

  var ISO = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:?\d{2})?)?$/;
  function lines(v) { return (v || "").split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); }
  function put(o, k, v) { if (v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)) o[k] = v; return o; }

  var TYPES = {
    Article: {
      label: "Article or blog post",
      note: "Google lists no required properties for Article markup, but a headline, image, dates and author help it understand the page. The author and dates must match what readers see on the page.",
      f: [["subtype", "Type", "select", ["BlogPosting", "Article", "NewsArticle"], "BlogPosting"], ["headline", "Headline", "text", "I rebuilt my own website for AI answers", true], ["url", "Page URL", "url", "https://example.com/blog/my-post", true], ["image", "Image URL", "url", "https://example.com/images/cover.png"],
        ["datePublished", "Date published", "text", "2026-12-06", true], ["dateModified", "Date modified", "text", "2026-12-08"], ["authorName", "Author name", "text", "Jyoti Prakash Mishra", true], ["authorUrl", "Author page URL", "url", "https://example.com/about"],
        ["publisherName", "Publisher name", "text", "Example Co"], ["publisherLogo", "Publisher logo URL", "url", "https://example.com/logo.png"]],
      build: function (v) {
        var o = { "@context": "https://schema.org", "@type": v.subtype || "BlogPosting" };
        put(o, "headline", v.headline); if (v.url) o.mainEntityOfPage = { "@type": "WebPage", "@id": v.url };
        put(o, "image", v.image ? [v.image] : null); put(o, "datePublished", v.datePublished); put(o, "dateModified", v.dateModified);
        if (v.authorName) { var a = { "@type": "Person", name: v.authorName }; put(a, "url", v.authorUrl); o.author = a; }
        if (v.publisherName) { var p = { "@type": "Organization", name: v.publisherName }; if (v.publisherLogo) p.logo = { "@type": "ImageObject", url: v.publisherLogo }; o.publisher = p; }
        return o;
      }
    },
    FAQPage: {
      label: "FAQ page",
      note: "Google stopped showing FAQ rich results in Search on 7 May 2026, so this markup will not give you a special listing. It still labels your questions and answers clearly for any system that reads structured data. The questions and answers must also appear in full on the page.",
      list: { key: "faq", label: "Questions and answers", a: ["Question", "Answer"], min: 1 },
      f: [],
      build: function (v, L) {
        var items = (L || []).filter(function (r) { return r[0] && r[1]; });
        return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(function (r) { return { "@type": "Question", name: r[0], acceptedAnswer: { "@type": "Answer", text: r[1] } }; }) };
      },
      need: function (v, L) { return (L || []).some(function (r) { return r[0] && r[1]; }) ? [] : ["Add at least one question with its answer."]; }
    },
    Organization: {
      label: "Organisation",
      note: "Organisation markup is not a rich result. It tells search and AI systems who you are, what your logo is and which profiles belong to you. Put it on your home page or about page.",
      f: [["name", "Organisation name", "text", "Example Co", true], ["url", "Website URL", "url", "https://example.com", true], ["logo", "Logo URL", "url", "https://example.com/logo.png"], ["description", "Short description", "textarea", "What the organisation does, in one or two sentences."],
        ["email", "Email", "text", "hello@example.com"], ["telephone", "Telephone", "text", "+91 98765 43210"], ["sameAs", "Other profiles (one URL per line)", "textarea", "https://www.linkedin.com/company/example"]],
      build: function (v) { var o = { "@context": "https://schema.org", "@type": "Organization" }; put(o, "name", v.name); put(o, "url", v.url); put(o, "logo", v.logo); put(o, "description", v.description); put(o, "email", v.email); put(o, "telephone", v.telephone); put(o, "sameAs", lines(v.sameAs)); return o; }
    },
    Person: {
      label: "Person",
      note: "Person markup is not a rich result. It describes you as an author or expert and links your website to your other profiles. Put it on your about page.",
      f: [["name", "Full name", "text", "Jyoti Prakash Mishra", true], ["url", "Website URL", "url", "https://example.com"], ["image", "Photo URL", "url", "https://example.com/me.jpg"], ["jobTitle", "Job title", "text", "Digital Marketing Manager"], ["worksFor", "Works for", "text", "Example Co"],
        ["description", "Short description", "textarea", "One or two sentences about you."], ["sameAs", "Other profiles (one URL per line)", "textarea", "https://www.linkedin.com/in/example"]],
      build: function (v) { var o = { "@context": "https://schema.org", "@type": "Person" }; put(o, "name", v.name); put(o, "url", v.url); put(o, "image", v.image); put(o, "jobTitle", v.jobTitle); if (v.worksFor) o.worksFor = { "@type": "Organization", name: v.worksFor }; put(o, "description", v.description); put(o, "sameAs", lines(v.sameAs)); return o; }
    },
    LocalBusiness: {
      label: "Local business",
      note: "Google's local business markup requires a name and an address to be eligible for a rich result. Keep the details identical to your Google Business Profile.",
      f: [["subtype", "Type", "select", ["LocalBusiness", "ProfessionalService", "Store", "Restaurant", "MedicalBusiness", "HealthAndBeautyBusiness", "AutomotiveBusiness", "FinancialService"], "LocalBusiness"], ["name", "Business name", "text", "Example Studio", true], ["url", "Website URL", "url", "https://example.com"], ["image", "Image URL", "url", "https://example.com/shopfront.jpg"],
        ["telephone", "Telephone", "text", "+91 98765 43210"], ["priceRange", "Price range", "text", "₹₹"], ["street", "Street address", "text", "12 Example Road", true], ["city", "City", "text", "Bhubaneswar", true], ["region", "State or region", "text", "Odisha"], ["postal", "Postal code", "text", "751001"], ["country", "Country code", "text", "IN"],
        ["lat", "Latitude", "text", "20.2961"], ["lng", "Longitude", "text", "85.8245"], ["hours", "Opening hours (one per line)", "textarea", "Mo-Fr 09:00-18:00\nSa 10:00-14:00"]],
      build: function (v) {
        var o = { "@context": "https://schema.org", "@type": v.subtype || "LocalBusiness" }; put(o, "name", v.name); put(o, "url", v.url); put(o, "image", v.image); put(o, "telephone", v.telephone); put(o, "priceRange", v.priceRange);
        var ad = { "@type": "PostalAddress" }; put(ad, "streetAddress", v.street); put(ad, "addressLocality", v.city); put(ad, "addressRegion", v.region); put(ad, "postalCode", v.postal); put(ad, "addressCountry", v.country); if (Object.keys(ad).length > 1) o.address = ad;
        var la = parseFloat(v.lat), lo = parseFloat(v.lng); if (!isNaN(la) && !isNaN(lo)) o.geo = { "@type": "GeoCoordinates", latitude: la, longitude: lo };
        put(o, "openingHours", lines(v.hours)); return o;
      },
      need: function (v) { var n = []; if (!v.street && !v.city) n.push("Add an address (street and city) because Google requires it."); return n; }
    },
    Product: {
      label: "Product",
      note: "Google needs a product name and at least one of offers, reviews or an aggregate rating for a product rich result. Only add ratings that real customers gave and that are shown on the page.",
      f: [["name", "Product name", "text", "Example Widget", true], ["description", "Description", "textarea", "A short description of the product."], ["image", "Image URL", "url", "https://example.com/widget.jpg"], ["sku", "SKU", "text", "WID-001"], ["brand", "Brand", "text", "Example Co"],
        ["url", "Product page URL", "url", "https://example.com/widget"], ["price", "Price", "text", "1999"], ["currency", "Currency code", "text", "INR"], ["availability", "Availability", "select", ["InStock", "OutOfStock", "PreOrder", "BackOrder"], "InStock"],
        ["ratingValue", "Average rating (1 to 5)", "text", "4.6"], ["reviewCount", "Number of ratings", "text", "128"]],
      build: function (v) {
        var o = { "@context": "https://schema.org", "@type": "Product" }; put(o, "name", v.name); put(o, "description", v.description); put(o, "image", v.image ? [v.image] : null); put(o, "sku", v.sku); if (v.brand) o.brand = { "@type": "Brand", name: v.brand };
        if (v.price) { var of = { "@type": "Offer" }; put(of, "url", v.url); of.price = v.price; of.priceCurrency = (v.currency || "INR").toUpperCase(); of.availability = "https://schema.org/" + (v.availability || "InStock"); o.offers = of; }
        var rv = parseFloat(v.ratingValue), rc = parseInt(v.reviewCount, 10); if (!isNaN(rv) && !isNaN(rc) && rc > 0) o.aggregateRating = { "@type": "AggregateRating", ratingValue: rv, reviewCount: rc };
        return o;
      },
      need: function (v) { return (v.price || (v.ratingValue && v.reviewCount)) ? [] : ["Add a price, or a rating with its count, because Google needs offers, a review or an aggregate rating."]; }
    },
    BreadcrumbList: {
      label: "Breadcrumbs",
      note: "Breadcrumb markup can show the page path in your Google listing. List the pages from the home page down to the current page, in order.",
      list: { key: "crumbs", label: "Breadcrumb trail, home page first", a: ["Page name", "Page URL"], min: 2 },
      f: [],
      build: function (v, L) {
        var items = (L || []).filter(function (r) { return r[0] && r[1]; });
        return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(function (r, i) { return { "@type": "ListItem", position: i + 1, name: r[0], item: r[1] }; }) };
      },
      need: function (v, L) { return (L || []).filter(function (r) { return r[0] && r[1]; }).length >= 2 ? [] : ["Add at least two pages: for example Home, then the current page."]; }
    }
  };

  Object.keys(TYPES).forEach(function (k) { var o = doc.createElement("option"); o.value = k; o.textContent = TYPES[k].label; typeSel.appendChild(o); });
  var pre = new URLSearchParams(location.search).get("type"); if (pre && TYPES[pre]) typeSel.value = pre;

  var state = {}, fieldsBox = $("#s-fields"), out = $("#s-out"), notes = $("#s-notes"), copyBtn = $("#s-copy"), tagToggle = $("#s-tag"), msg = $("#s-msg"), noteBox = $("#s-typenote");
  Object.keys(TYPES).forEach(function (k) { state[k] = { v: {}, L: TYPES[k].list ? [["", ""], ["", ""]] : null }; });
  state.FAQPage.L = [["", ""]]; state.BreadcrumbList.L = [["Home", ""], ["", ""]];

  function render() {
    var t = TYPES[typeSel.value], st = state[typeSel.value];
    fieldsBox.textContent = ""; noteBox.textContent = t.note;
    t.f.forEach(function (f) {
      var id = "s-f-" + f[0], wrap = doc.createElement("div"); wrap.className = "field";
      var lab = doc.createElement("label"); lab.setAttribute("for", id); lab.textContent = f[1] + (f[5] ? " (required)" : "");
      var inp;
      if (f[2] === "select") { inp = doc.createElement("select"); f[3].forEach(function (op) { var o = doc.createElement("option"); o.value = op; o.textContent = op; inp.appendChild(o); }); inp.value = st.v[f[0]] || f[4]; }
      else if (f[2] === "textarea") { inp = doc.createElement("textarea"); inp.rows = 3; inp.value = st.v[f[0]] || ""; inp.setAttribute("placeholder", "e.g. " + f[3].replace(/\n.*/, "")); }
      else { inp = doc.createElement("input"); inp.type = "text"; inp.value = st.v[f[0]] || ""; inp.setAttribute("placeholder", "e.g. " + f[3]); inp.setAttribute("autocomplete", "off"); if (f[2] === "url") inp.setAttribute("inputmode", "url"); }
      inp.id = id; inp.setAttribute("maxlength", "1500");
      inp.addEventListener("input", function () { st.v[f[0]] = inp.value.trim() ? inp.value : ""; update(); });
      inp.addEventListener("change", function () { st.v[f[0]] = inp.value; update(); });
      if (f[2] === "select" && !st.v[f[0]]) st.v[f[0]] = inp.value;
      wrap.appendChild(lab); wrap.appendChild(inp); fieldsBox.appendChild(wrap);
    });
    if (t.list) renderList(t, st);
    update();
  }
  function renderList(t, st) {
    var wrap = doc.createElement("div"); wrap.className = "field";
    var h = doc.createElement("span"); h.className = "lbl"; h.textContent = t.list.label; wrap.appendChild(h);
    var box = doc.createElement("div"); box.className = "rows"; wrap.appendChild(box);
    function draw() {
      box.textContent = "";
      st.L.forEach(function (row, i) {
        var r = doc.createElement("div"); r.className = "row-item";
        var a = doc.createElement(t.list.key === "faq" ? "input" : "input"); a.type = "text"; a.setAttribute("placeholder", t.list.a[0]); a.value = row[0]; a.setAttribute("aria-label", t.list.a[0] + " " + (i + 1)); a.maxLength = 300;
        var b = t.list.key === "faq" ? doc.createElement("textarea") : doc.createElement("input"); if (b.tagName === "INPUT") b.type = "text"; else b.rows = 3; b.setAttribute("placeholder", t.list.a[1]); b.value = row[1]; b.setAttribute("aria-label", t.list.a[1] + " " + (i + 1)); b.maxLength = 1500;
        a.addEventListener("input", function () { row[0] = a.value; update(); }); b.addEventListener("input", function () { row[1] = b.value; update(); });
        var x = doc.createElement("button"); x.type = "button"; x.className = "btn btn-ghost btn-small"; x.textContent = "Remove"; x.setAttribute("aria-label", "Remove row " + (i + 1));
        x.addEventListener("click", function () { if (st.L.length > 1) { st.L.splice(i, 1); draw(); update(); } });
        r.appendChild(a); r.appendChild(b); r.appendChild(x); box.appendChild(r);
      });
    }
    draw();
    var add = doc.createElement("button"); add.type = "button"; add.className = "btn btn-ghost btn-small"; add.textContent = t.list.key === "faq" ? "Add another question" : "Add another page";
    add.addEventListener("click", function () { st.L.push(["", ""]); draw(); }); wrap.appendChild(add);
    fieldsBox.appendChild(wrap);
  }

  function update() {
    var key = typeSel.value, t = TYPES[key], st = state[key], v = st.v, problems = [], good = [];
    var obj = t.build(v, st.L);
    t.f.forEach(function (f) { if (f[5] && !(v[f[0]] || "").trim()) problems.push(f[1] + " is missing."); });
    t.f.forEach(function (f) {
      var val = (v[f[0]] || "").trim();
      if (f[2] === "url" && val && !/^https?:\/\/\S+\.\S+/.test(val)) problems.push(f[1] + " should start with https:// and be a full address.");
      if (/^date/.test(f[0]) && val && !ISO.test(val)) problems.push(f[1] + " should look like 2026-12-06 (year, month, day).");
      if (f[0] === "sameAs") lines(v.sameAs).forEach(function (u) { if (!/^https?:\/\/\S+/.test(u)) problems.push("Profile link '" + u.slice(0, 40) + "' should start with https://."); });
    });
    if (t.list && t.list.key === "crumbs") st.L.forEach(function (r) { if (r[1] && !/^https?:\/\/\S+/.test(r[1])) problems.push("Breadcrumb URL '" + r[1].slice(0, 40) + "' should start with https://."); });
    if (t.need) problems = problems.concat(t.need(v, st.L));
    var any = Object.keys(obj).some(function (k) { var x = obj[k]; return k.charAt(0) !== "@" && !(Array.isArray(x) && !x.length); });
    var json = JSON.stringify(obj, null, 2);
    var text = any ? (tagToggle.checked ? '<script type="application/ld+json">\n' + json + "\n</script>" : json) : "";
    out.value = text; copyBtn.disabled = !text;
    notes.textContent = ""; notes.className = "u-notes" + (problems.length ? " err" : "");
    (problems.length ? problems : (any ? ["No problems found. Test the markup on your live page before you rely on it."] : [])).forEach(function (p) { var li = doc.createElement("li"); li.textContent = p; notes.appendChild(li); });
    if (any) { try { JSON.parse(json); } catch (e) { problems.push("Generated JSON is invalid."); } }
  }

  typeSel.addEventListener("change", render);
  tagToggle.addEventListener("change", update);
  $("#s-clear").addEventListener("click", function () { var k = typeSel.value; state[k] = { v: {}, L: TYPES[k].list ? (k === "FAQPage" ? [["", ""]] : [["Home", ""], ["", ""]]) : null }; render(); });
  copyBtn.addEventListener("click", function () {
    if (!out.value) return;
    var ok = function () { msg.textContent = "Copied. Paste it into the head or body of your page."; msg.className = "qr-msg"; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value).then(ok, function () { out.select(); msg.textContent = "Select the code and copy it by hand."; msg.className = "qr-msg err"; });
    else { out.select(); msg.textContent = "Select the code and copy it by hand."; msg.className = "qr-msg err"; }
  });
  render();
})();
