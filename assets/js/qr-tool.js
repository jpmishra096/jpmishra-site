/* QR code tool UI. Everything happens in this browser tab: no requests, no cookies, no storage. */
(function () {
  "use strict";
  var doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  if (!window.JPQR) return;

  var TYPES = ["url", "pdf", "contact", "text", "sms", "email", "phone"];
  var type = "url", logo = null, current = null, timer = null, touched = false;
  var canvas = $("#qr-canvas"), stage = $("#qr-stage"), msg = $("#qr-msg"), meta = $("#qr-meta"), sizeSel = $("#qr-size");
  var dl = $$("[data-dl]");

  /* ---------- helpers ---------- */
  function val(id) { var e = doc.getElementById(id); return e ? e.value.trim() : ""; }
  function fail(t) { return { ok: false, error: t }; }
  function good(t) { return { ok: true, text: t }; }

  function webUrl(raw, what) {
    var v = raw.trim();
    if (!v) return fail("");
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = "https://" + v;
    var u;
    try { u = new URL(v); } catch (e) { return fail("Enter a valid " + what + ", like https://example.com"); }
    if (!/^https?:$/.test(u.protocol) || u.hostname.indexOf(".") < 1) return fail("Enter a valid " + what + ", like https://example.com");
    if (v.length > 1500) return fail("That address is very long. Use a shorter link.");
    return good(v);
  }
  var DIGIT_ZEROS = [0x660, 0x6F0, 0x966, 0x9E6, 0xA66, 0xAE6, 0xB66, 0xBE6, 0xC66, 0xCE6, 0xD66, 0xE50, 0xFF10];
  function phone(raw, needPlus) {
    var v = String(raw).trim();
    if (!v) return fail("");
    // digits typed in other scripts (Arabic, Devanagari, Odia, full-width and so on) become 0-9
    v = Array.from(v).map(function (ch) {
      var cp = ch.codePointAt(0);
      for (var i = 0; i < DIGIT_ZEROS.length; i++) if (cp >= DIGIT_ZEROS[i] && cp <= DIGIT_ZEROS[i] + 9) return String(cp - DIGIT_ZEROS[i]);
      return ch;
    }).join("");
    v = v.replace(/[\uFF0B\uFE62\u207A]/g, "+");                                   // look-alike plus signs
    v = v.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g, ""); // invisible direction marks that come with copied numbers
    v = v.replace(/\(\s*0\s*\)/g, "");                                             // +44 (0) 7911 becomes +44 7911
    v = v.replace(/[\s\u00A0\u2000-\u200A\u202F\u205F\u3000().\-\u2010-\u2015\u2212\/\u00B7\u2022]/g, "");
    if (/^00[1-9]/.test(v)) v = "+" + v.slice(2);                                       // 00 44 ... is the international prefix
    if (needPlus && v.charAt(0) !== "+") return fail("Start with + and the country code, for example +91 98765 43210");
    if (/[^0-9+]/.test(v) || v.lastIndexOf("+") > 0) return fail("Use digits only, with an optional + at the start. Letters and extensions are not supported.");
    if (/^\+0/.test(v)) return fail("A country code does not start with 0. After the + put the country code, for example +44 or +971.");
    if (!/^\+?[0-9]{6,15}$/.test(v)) return fail("A phone number has 6 to 15 digits including the country code.");
    return good(v);
  }
  function email(raw) {
    var v = raw.trim();
    if (!v) return fail("");
    if (v.length > 120 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(v)) return fail("Enter a valid email address.");
    return good(v);
  }
  function vEsc(s) { return s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/;/g, "\;").replace(/,/g, "\\,"); }

  var BUILD = {
    url: function () { return webUrl(val("f-url"), "web address"); },
    pdf: function () { return webUrl(val("f-pdf"), "link to your PDF"); },
    text: function () {
      var t = $("#f-text").value;
      if (!t.trim()) return fail("");
      return good(t.slice(0, 220));
    },
    phone: function () {
      var p = phone(val("f-phone"), false);
      return p.ok ? good("tel:" + p.text) : p;
    },
    sms: function () {
      var p = phone(val("f-sms-num"), true);
      if (!p.ok) return p;
      var body = $("#f-sms-msg").value.slice(0, 200);
      return good("sms:" + p.text + (body.trim() ? "?body=" + encodeURIComponent(body) : ""));
    },
    email: function () {
      var e = email(val("f-em-to"));
      if (!e.ok) return e;
      var parts = [], s = val("f-em-sub"), b = $("#f-em-body").value;
      if (s) parts.push("subject=" + encodeURIComponent(s));
      if (b.trim()) parts.push("body=" + encodeURIComponent(b));
      return good("mailto:" + e.text + (parts.length ? "?" + parts.join("&") : ""));
    },
    contact: function () {
      var pre = val("f-c-pre"), fn = val("f-c-first"), ln = val("f-c-last"), org = val("f-c-org"), title = val("f-c-title"),
        em = val("f-c-email"), ph = val("f-c-phone"), country = val("f-c-country"), site = val("f-c-site");
      if (!fn && !ln && !org) return fail(!(pre || title || em || ph || country || site) ? "" : "Add at least a first name, last name or organization.");
      if (em) { var e = email(em); if (!e.ok) return e; }
      if (ph) { var p = phone(ph, false); if (!p.ok) return p; ph = p.text; }
      if (site) { var w = webUrl(site, "website address"); if (!w.ok) return w; site = w.text; }
      var full = [pre, fn, ln].filter(Boolean).join(" ") || org;
      var L = ["BEGIN:VCARD", "VERSION:3.0", "N:" + vEsc(ln) + ";" + vEsc(fn) + ";;" + vEsc(pre) + ";", "FN:" + vEsc(full)];
      if (org) L.push("ORG:" + vEsc(org));
      if (title) L.push("TITLE:" + vEsc(title));
      if (ph) L.push("TEL;TYPE=CELL:" + ph);
      if (em) L.push("EMAIL:" + vEsc(em));
      if (country) L.push("ADR;TYPE=WORK:;;;;;;" + vEsc(country));
      if (site) L.push("URL:" + vEsc(site));
      L.push("END:VCARD");
      return good(L.join("\r\n"));
    }
  };

  /* ---------- render ---------- */
  function setMsg(t, isErr) { msg.textContent = t || ""; msg.classList.toggle("err", !!isErr); }
  function setReady(on) {
    stage.classList.toggle("ready", on);
    dl.forEach(function (b) { b.disabled = !on; });
  }
  function useLogo() { return type === "url" && logo; }

  function update() {
    var r = BUILD[type]();
    if (!r.ok) {
      current = null; setReady(false); meta.textContent = "";
      setMsg(touched ? r.error : "", true);
      return;
    }
    try {
      var qr = JPQR.encode(r.text, { ecl: useLogo() ? "H" : "M", boost: !useLogo() });
      JPQR.draw(canvas, qr, { px: 720, logo: useLogo() ? logo : null });
      current = { qr: qr, text: r.text };
      setReady(true); setMsg("");
      meta.textContent = "Ready. Version " + qr.version + ", " + qr.size + " x " + qr.size + " modules, error correction " + qr.ecl + ".";
    } catch (e) {
      current = null; setReady(false); meta.textContent = "";
      setMsg("That is too much for one QR code. Please shorten it.", true);
    }
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(update, 120); }

  /* ---------- tabs ---------- */
  function select(t, focus) {
    if (TYPES.indexOf(t) < 0) t = "url";
    type = t; touched = false;
    $$(".qr-tab").forEach(function (b) {
      var on = b.getAttribute("data-type") === t;
      b.setAttribute("aria-selected", on ? "true" : "false"); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
    });
    $$(".qr-panel").forEach(function (p) { p.hidden = p.getAttribute("data-type") !== t; });
    try { history.replaceState(null, "", "#" + t); } catch (e) {}
    update();
  }
  $$(".qr-tab").forEach(function (b, i, all) {
    b.addEventListener("click", function () { select(b.getAttribute("data-type")); });
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); select(all[(i + d + all.length) % all.length].getAttribute("data-type"), true); }
    });
  });

  /* ---------- inputs ---------- */
  $("#qr-form").addEventListener("input", function (e) {
    touched = true;
    if (e.target.id === "f-text") counter(e.target, "c-text", 220);
    if (e.target.id === "f-sms-msg") counter(e.target, "c-sms", 200);
    schedule();
  });
  $("#qr-form").addEventListener("submit", function (e) { e.preventDefault(); touched = true; update(); });
  function counter(el, id, max) {
    var c = doc.getElementById(id), n = el.value.length;
    c.textContent = n + " / " + max; c.classList.toggle("warn", n >= max);
  }

  /* ---------- logo (URL type only) ---------- */
  var logoIn = $("#f-logo"), thumb = $("#logo-thumb"), logoClear = $("#logo-clear");
  logoIn.addEventListener("change", function () {
    var f = logoIn.files && logoIn.files[0];
    if (!f) return;
    if (!/^image\//.test(f.type) || f.size > 2 * 1024 * 1024) { setMsg("Choose an image file under 2 MB (PNG, JPG, SVG or WebP).", true); logoIn.value = ""; return; }
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        logo = JPQR.logoToBW(im, 200);
        var tc = thumb.getContext("2d"); thumb.width = thumb.height = 54; tc.drawImage(logo, 0, 0, 54, 54);
        thumb.classList.add("on"); logoClear.hidden = false; touched = true; update();
      };
      im.onerror = function () { setMsg("That image could not be read. Try a PNG or JPG.", true); };
      im.src = rd.result;
    };
    rd.readAsDataURL(f);
  });
  logoClear.addEventListener("click", function () {
    logo = null; logoIn.value = ""; thumb.classList.remove("on"); logoClear.hidden = true; update();
  });

  /* ---------- downloads ---------- */
  function stamp() { var d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); }
  function save(blob, ext) {
    var a = doc.createElement("a"), u = URL.createObjectURL(blob);
    a.href = u; a.download = "qr-code-" + type + "-" + stamp() + "." + ext;
    doc.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  dl.forEach(function (b) {
    b.addEventListener("click", function () {
      if (!current) return;
      var fmt = b.getAttribute("data-dl"), px = parseInt(sizeSel.value, 10) || 1000, lg = useLogo() ? logo : null;
      if (fmt === "svg") { save(new Blob([JPQR.svg(current.qr, { px: px, logo: lg })], { type: "image/svg+xml" }), "svg"); return; }
      var c = doc.createElement("canvas");
      JPQR.draw(c, current.qr, { px: px, logo: lg });
      c.toBlob(function (blob) { if (blob) save(blob, fmt === "jpg" ? "jpg" : "png"); }, fmt === "jpg" ? "image/jpeg" : "image/png", 0.95);
    });
  });

  /* ---------- no copying from the preview: download to save ---------- */
  ["contextmenu", "dragstart", "selectstart", "copy", "cut"].forEach(function (ev) {
    stage.addEventListener(ev, function (e) { e.preventDefault(); });
  });

  /* ---------- start ---------- */
  counter($("#f-text"), "c-text", 220); counter($("#f-sms-msg"), "c-sms", 200);
  select((location.hash || "").replace("#", "") || "url");
  window.addEventListener("hashchange", function () { var h = (location.hash || "").replace("#", ""); if (TYPES.indexOf(h) > -1 && h !== type) select(h); });
})();
