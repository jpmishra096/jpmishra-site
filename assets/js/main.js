/* Site behaviour. Plain JS, no dependencies. */
(function () {
  "use strict";

  var C = window.SITE || {};
  var doc = document;
  var root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Config-driven bits ---------- */
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  if (C.photo) {
    $$("[data-photo]").forEach(function (fig) {
      var img = $("img", fig);
      img.addEventListener("load", function () { fig.hidden = false; root.classList.add("has-photo"); });
      img.src = C.photo;
    });
  }

  /* ---------- Theme toggle ---------- */
  var themeBtn = $("#theme-toggle");
  function currentTheme() {
    return root.getAttribute("data-theme") ||
      (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  }
  function syncThemeColor() {
    var m = $('meta[name="theme-color"]');
    if (m) m.setAttribute("content", currentTheme() === "light" ? "#f2f6f3" : "#071b15");
  }
  syncThemeColor();
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = currentTheme() === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch (e) {}
      syncThemeColor();
    });
  }

  /* ---------- Mobile menu ---------- */
  var menuBtn = $("#menu-toggle");
  function setMenu(open) {
    root.classList.toggle("menu-open", open);
    if (menuBtn) {
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
  }
  if (menuBtn) {
    menuBtn.addEventListener("click", function () { setMenu(!root.classList.contains("menu-open")); });
    $$("#nav a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
    /* outside-click */ doc.addEventListener("click", function (e) { var n = $("#nav"); if (n && !n.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false); });
  }

  /* ---------- Scroll: header state + progress bar ---------- */
  var header = $(".site-header");
  var bar = $(".progress");
  var ticking = false;
  function onScroll() {
    var y = window.scrollY || 0;
    var max = (doc.documentElement.scrollHeight - window.innerHeight) || 1;
    if (header) header.classList.toggle("scrolled", y > 8);
    if (bar) bar.style.setProperty("--p", Math.min(1, y / max).toFixed(4));
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll (with stagger) + counters ---------- */
  $$("[data-stagger]").forEach(function (group) {
    $$(".reveal", group).forEach(function (el, i) { el.style.setProperty("--d", (i * 0.09).toFixed(2) + "s"); });
  });
  $$(".hero-copy .reveal").forEach(function (el, i) { el.style.setProperty("--d", (i * 0.1).toFixed(2) + "s"); });

  function countUp(span) {
    var end = parseFloat(span.getAttribute("data-count"));
    var suffix = span.getAttribute("data-suffix") || "";
    if (reduceMotion || isNaN(end)) { span.textContent = end + suffix; return; }
    var start = null, dur = 1400;
    function step(ts) {
      if (start === null) start = ts;
      var t = Math.min(1, (ts - start) / dur);
      span.textContent = Math.round(end * (1 - Math.pow(1 - t, 3))) + suffix;
      if (t < 1) window.requestAnimationFrame(step);
    }
    span.textContent = "0" + suffix;
    window.requestAnimationFrame(step);
  }

  var io = null;
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        $$("[data-count]", en.target).forEach(countUp);
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  }
  function watch(el) { if (io) io.observe(el); else el.classList.add("in"); }
  $$(".reveal").forEach(watch);

  /* ---------- Pointer spotlight on glass cards ---------- */
  doc.addEventListener("pointermove", function (e) {
    var card = e.target.closest && e.target.closest(".glass");
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (e.clientX - r.left) + "px");
    card.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });

  /* ---------- Active nav link (home page sections) ---------- */
  var navLinks = $$('#nav a[href^="#"]:not(.btn)');
  if (io && navLinks.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) {
          a.setAttribute("aria-current", a.getAttribute("href") === "#" + en.target.id ? "true" : "false");
        });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navLinks.forEach(function (a) { var s = $(a.getAttribute("href")); if (s) spy.observe(s); });
  }

  /* ---------- Latest insights strip (home page) ---------- */
  var postsBox = $("#latest-posts");
  if (postsBox && C.latestPostsUrl && window.fetch) {
    fetch(C.latestPostsUrl, { headers: { "Accept": "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var posts = data && data.posts ? data.posts.slice(0, 3) : [];
        if (!posts.length) return;
        posts.forEach(function (p, i) {
          var a = doc.createElement("a");
          a.className = "glass hover post-card reveal";
          a.href = p.url;
          a.style.setProperty("--d", (i * 0.09).toFixed(2) + "s");
          var meta = doc.createElement("span"); meta.className = "meta";
          meta.textContent = [p.date_label, p.reading_time].filter(Boolean).join(" · ");
          var h = doc.createElement("h3"); h.textContent = p.title;
          var d = doc.createElement("p"); d.textContent = p.excerpt || "";
          var m = doc.createElement("span"); m.className = "more"; m.textContent = "Read the note →";
          a.appendChild(meta); a.appendChild(h); a.appendChild(d); a.appendChild(m);
          postsBox.appendChild(a);
          watch(a);
        });
        var sec = $("#insights");
        if (sec) sec.hidden = false;
        $$('a[href="/insights/"]').forEach(function (l) { l.hidden = false; });
      })
      .catch(function () {});
  }

  /* ==========================================================================
     ANALYTICS CONSENT (GA4 / Clarity load only after "Accept")
     ========================================================================== */
  var A = C.analytics || {};
  var hasAnalytics = !!(A.gtmId || A.ga4Id || A.clarityId);

  function loadScript(src) {
    var s = doc.createElement("script"); s.async = true; s.src = src; doc.head.appendChild(s);
  }
  function startAnalytics() {
    if (A.gtmId && !window.__gtm) {
      window.__gtm = true;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
      loadScript("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(A.gtmId));
    }
    if (A.ga4Id && !window.__ga4) {
      window.__ga4 = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", A.ga4Id, { anonymize_ip: true });
      loadScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(A.ga4Id));
    }
    if (A.clarityId && !window.__clarity) {
      window.__clarity = true;
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      loadScript("https://www.clarity.ms/tag/" + encodeURIComponent(A.clarityId));
    }
  }
  function getConsent() { try { return localStorage.getItem("consent"); } catch (e) { return null; } }
  function setConsent(v) { try { localStorage.setItem("consent", v); } catch (e) {} }

  function showBanner() {
    if ($(".consent")) return;
    var box = doc.createElement("div");
    box.className = "consent glass"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Analytics preference");
    var p = doc.createElement("p");
    p.textContent = "I'd like to use privacy-conscious analytics to understand which pages help visitors. Nothing loads unless you agree.";
    var acts = doc.createElement("div"); acts.className = "acts";
    var yes = doc.createElement("button"); yes.type = "button"; yes.className = "btn btn-small"; yes.textContent = "Accept";
    var no = doc.createElement("button"); no.type = "button"; no.className = "btn btn-small btn-ghost"; no.textContent = "Decline";
    yes.addEventListener("click", function () { setConsent("granted"); box.remove(); startAnalytics(); });
    no.addEventListener("click", function () { setConsent("denied"); box.remove(); });
    acts.appendChild(yes); acts.appendChild(no); box.appendChild(p); box.appendChild(acts);
    doc.body.appendChild(box);
  }
  if (hasAnalytics) {
    var c = getConsent();
    if (c === "granted") startAnalytics(); else if (c !== "denied") showBanner();
  }
  $$("[data-consent-reset]").forEach(function (b) {
    if (!hasAnalytics) { b.hidden = true; return; }
    b.addEventListener("click", function () { try { localStorage.removeItem("consent"); } catch (e) {} showBanner(); });
  });

  /* ==========================================================================
     CONTACT FORM
     Layers: honeypot field, signed one-time token with minimum fill time,
     server-side validation + rate limiting (api/contact.php), optional Turnstile.
     ========================================================================== */
  var form = $("#contact-form");
  if (!form) return;

  var endpoint = C.contactEndpoint || form.getAttribute("action");
  var statusEl = $("#form-status");
  var submitBtn = $('button[type="submit"]', form);
  var btnLabel = $(".btn-label", submitBtn);
  var successBox = $("#form-success");
  var tokenInput = form.elements.token;
  var topic = form.elements.topic;
  var message = form.elements.message;
  var hint = $("#f-hint");
  var tokenIssuedAt = 0;
  var tokenPromise = null;
  var MIN_FILL_MS = 3500;

  function fallbackEmail() { try { return atob(C.fallbackEmailB64 || ""); } catch (e) { return ""; } }
  function setStatus(text, isError) { statusEl.textContent = text || ""; statusEl.classList.toggle("error", !!isError); }

  topic.addEventListener("change", function () {
    var opt = topic.options[topic.selectedIndex];
    var prompt = opt && opt.getAttribute("data-prompt");
    hint.textContent = prompt || "";
    if (prompt) message.setAttribute("placeholder", prompt);
  });

  function getToken() {
    if (C.useToken === false) return Promise.resolve();
    if (tokenPromise) return tokenPromise;
    tokenPromise = fetch(endpoint + "?token=1", { cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok || !j.token) throw new Error("token");
        tokenInput.value = j.token;
        tokenIssuedAt = Date.now();
      })
      .catch(function (err) { tokenPromise = null; throw err; });
    return tokenPromise;
  }
  form.addEventListener("focusin", function () { getToken().catch(function () {}); }, { once: true });

  if (C.turnstileSiteKey) {
    var s = doc.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true; s.defer = true;
    s.onload = function () { if (window.turnstile) window.turnstile.render("#captcha", { sitekey: C.turnstileSiteKey, theme: "auto" }); };
    doc.head.appendChild(s);
  }

  function markValidity() {
    var firstBad = null;
    $$(".field", form).forEach(function (f) {
      var control = $("input, select, textarea", f);
      var bad = control && !control.checkValidity();
      f.classList.toggle("invalid", !!bad);
      if (bad && !firstBad) firstBad = control;
    });
    return firstBad;
  }
  form.addEventListener("input", function (e) {
    var f = e.target.closest(".field");
    if (f && e.target.checkValidity()) f.classList.remove("invalid");
  });

  function busy(on) { submitBtn.disabled = on; btnLabel.textContent = on ? "Sending..." : "Send message"; }

  function showSuccess(text) {
    if (text) $("#success-text").textContent = text;
    form.hidden = true;
    successBox.hidden = false;
    successBox.focus({ preventScroll: true });
    successBox.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    setStatus("");
    var bad = markValidity();
    if (bad || !form.checkValidity()) {
      setStatus("Please complete the highlighted fields.", true);
      if (bad) bad.focus();
      return;
    }
    busy(true);

    getToken().then(function () {
      var wait = C.useToken === false ? 0 : Math.max(0, MIN_FILL_MS - (Date.now() - tokenIssuedAt));
      return new Promise(function (res) { setTimeout(res, wait); });
    }).then(function () {
      return fetch(endpoint, { method: "POST", body: new FormData(form), credentials: "same-origin", headers: { "Accept": "application/json" } });
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false }; }).then(function (j) { return { status: r.status, body: j }; });
    }).then(function (res) {
      if (res.body && res.body.ok) { showSuccess(res.body.message); return; }
      var msg = (res.body && res.body.error) || "Something went wrong. Please try again.";
      if (res.status === 429) msg = "You've sent a few messages already. Please try again a little later.";
      setStatus(msg, true);
      tokenPromise = null; tokenInput.value = "";
      if (window.turnstile && C.turnstileSiteKey) window.turnstile.reset();
      if (window.JPCaptcha) window.JPCaptcha.refreshAll(form);
      busy(false);
    }).catch(function () {
      var mail = fallbackEmail();
      setStatus("I couldn't send that just now. Please try again" + (mail ? " or write to " + mail : "") + ".", true);
      tokenPromise = null; tokenInput.value = "";
      if (window.JPCaptcha) window.JPCaptcha.refreshAll(form);
      busy(false);
    });
  });
})();
