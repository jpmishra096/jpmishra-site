/* Free UTM link builder. Runs in the browser only: nothing is sent or stored. */
(function () {
  "use strict";
  var doc = document;
  function $(s) { return doc.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(doc.querySelectorAll(s)); }

  var F = { url: $("#u-url"), source: $("#u-source"), medium: $("#u-medium"), campaign: $("#u-campaign"),
    id: $("#u-id"), term: $("#u-term"), content: $("#u-content") };
  var tidy = $("#u-tidy"), out = $("#u-out"), notes = $("#u-notes"), msg = $("#u-msg");
  var stage = $("#u-stage"), canvas = $("#u-canvas"), meta = $("#u-meta");
  var copyBtn = $("#u-copy"), dlBtns = $$("[data-udl]");
  if (!F.url || !out) return;

  var MEDIUMS = ["cpc", "ppc", "paid-search", "email", "social", "paid-social", "organic", "referral", "display", "affiliate", "video", "sms", "qr", "print", "push"];
  var current = { url: "", qr: null };

  function clean(v, keepCase) {
    v = (v || "").replace(/^\s+|\s+$/g, "");
    if (tidy.checked) { v = v.replace(/\s+/g, "-"); if (!keepCase) v = v.toLowerCase(); }
    return v;
  }

  function parseUrl(raw) {
    raw = (raw || "").replace(/^\s+|\s+$/g, "");
    if (!raw) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = "https://" + raw;
    var u;
    try { u = new URL(raw); } catch (e) { return false; }
    if (u.protocol !== "http:" && u.protocol !== "https:") return false;
    if (u.hostname.indexOf(".") < 1 && u.hostname !== "localhost") return false;
    return u;
  }

  function build() {
    var notesList = [], u = parseUrl(F.url.value);
    var src = clean(F.source.value), med = clean(F.medium.value), cam = clean(F.campaign.value);
    var vals = [["utm_source", src], ["utm_medium", med], ["utm_campaign", cam], ["utm_id", clean(F.id.value, true)],
      ["utm_term", clean(F.term.value)], ["utm_content", clean(F.content.value)]];

    var missing = [];
    if (u === null) missing.push("website URL");
    if (!src) missing.push("source");
    if (!med) missing.push("medium");
    if (!cam) missing.push("campaign name");

    if (u === false) { render("", ["That does not look like a valid web address. Use a full link such as https://example.com/page."], true); return; }
    if (missing.length) { render("", ["Still needed: " + missing.join(", ") + "."], false); return; }

    var kept = [], replaced = false;
    u.searchParams.forEach(function (v, k) {
      if (/^utm_/i.test(k)) replaced = true; else kept.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
    });
    vals.forEach(function (p) { if (p[1]) kept.push(p[0] + "=" + encodeURIComponent(p[1])); });
    var link = u.protocol + "//" + u.host + (u.pathname || "/") + "?" + kept.join("&") + u.hash;

    if (replaced) notesList.push("This link already had UTM tags. They were replaced with the values you entered.");
    if (MEDIUMS.indexOf(med) < 0) notesList.push("The medium \"" + med + "\" is not one of the common values (" + MEDIUMS.slice(0, 8).join(", ") + "). That is fine, but GA4 groups traffic into channels using the medium, so standard names report more cleanly.");
    if (!tidy.checked && (/[A-Z]/.test(src + med + cam) || /\s/.test(src + med + cam))) notesList.push("Capital letters and spaces are treated as different values in reports (\"Email\" and \"email\" split into two rows). Turn on \"Tidy values\" to avoid that.");
    if (/utm_/i.test(u.hash)) notesList.push("A # fragment in the link can hide tags from some tools. Put UTM tags before the #.");
    if (link.length > 1500) notesList.push("This link is long. Long links make dense QR codes that are harder to scan. Shorten the page address if you can.");
    render(link, notesList, false);
  }

  function render(link, list, isErr) {
    current.url = link;
    out.value = link;
    notes.textContent = "";
    list.forEach(function (t) { var li = doc.createElement("li"); li.textContent = t; notes.appendChild(li); });
    notes.className = "u-notes" + (isErr ? " err" : "");
    copyBtn.disabled = !link;
    msg.textContent = ""; msg.className = "qr-msg";
    drawQR(link);
  }

  function drawQR(link) {
    var ok = false;
    if (link && window.JPQR) {
      try {
        var qr = window.JPQR.encode(link, { ecl: "M", boost: true });
        window.JPQR.draw(canvas, qr, { px: 720 });
        current.qr = qr; ok = true;
        meta.textContent = "QR code ready: scans to your tagged link.";
      } catch (e) { meta.textContent = "This link is too long for a QR code."; }
    } else { meta.textContent = link ? "" : "Fill in the required fields to see your link and QR code."; }
    stage.classList.toggle("ready", ok);
    if (!ok) current.qr = null;
    dlBtns.forEach(function (b) { b.disabled = !ok; });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      try { out.focus(); out.select(); doc.execCommand("copy") ? res() : rej(); } catch (e) { rej(e); }
    });
  }
  copyBtn.addEventListener("click", function () {
    if (!current.url) return;
    copyText(current.url).then(function () { msg.textContent = "Copied. Paste it into your ad, email or post."; msg.className = "qr-msg"; })
      .catch(function () { out.focus(); out.select(); msg.textContent = "Press Ctrl+C (or Cmd+C) to copy the selected link."; });
  });

  function save(blob, ext) {
    var a = doc.createElement("a"), url = URL.createObjectURL(blob);
    a.href = url; a.download = "utm-link-qr." + ext; doc.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
  }
  dlBtns.forEach(function (b) {
    b.addEventListener("click", function () {
      if (!current.qr) return;
      var fmt = b.getAttribute("data-udl");
      if (fmt === "svg") { save(new Blob([window.JPQR.svg(current.qr, { px: 1000 })], { type: "image/svg+xml" }), "svg"); return; }
      var c = doc.createElement("canvas");
      window.JPQR.draw(c, current.qr, { px: 1000 });
      c.toBlob(function (bl) { if (bl) save(bl, "png"); }, "image/png");
    });
  });

  $$("[data-preset-source]").forEach(function (b) {
    b.addEventListener("click", function () { F.source.value = b.getAttribute("data-preset-source"); F.medium.value = b.getAttribute("data-preset-medium"); build(); });
  });
  var clear = $("#u-clear");
  if (clear) clear.addEventListener("click", function () { Object.keys(F).forEach(function (k) { F[k].value = ""; }); build(); F.url.focus(); });

  Object.keys(F).forEach(function (k) { F[k].addEventListener("input", build); });
  tidy.addEventListener("change", build);
  $("#u-form").addEventListener("submit", function (e) { e.preventDefault(); });
  build();
})();
