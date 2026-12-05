/* Homepage interactions: charts, scroll effects, cursor, dot grid, tabs. Plain JS. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var fmt = function (n) { return Math.round(n).toLocaleString("en-US"); };

  /* ---------- Hero headline: stagger words in ---------- */
  var title = $(".hero-title");
  if (title) {
    $$(".w", title).forEach(function (w, i) { w.style.setProperty("--i", i); });
    window.requestAnimationFrame(function () { window.requestAnimationFrame(function () { title.classList.add("in"); }); });
  }

  /* ---------- Reveal on scroll ---------- */
  function countUp(el) {
    var end = parseFloat(el.getAttribute("data-count")), dec = parseInt(el.getAttribute("data-dec") || "0", 10);
    if (isNaN(end)) return;
    if (reduce) { el.textContent = end.toFixed(dec); return; }
    var t0 = null;
    (function step(ts) {
      if (t0 === null) t0 = ts;
      var t = clamp((ts - t0) / 1400, 0, 1);
      el.textContent = (end * (1 - Math.pow(1 - t, 3))).toFixed(dec);
      if (t < 1) window.requestAnimationFrame(step);
    })(performance.now());
  }
  $$("[data-fade]").forEach(function (el, i) { if (!el.style.getPropertyValue("--d")) el.style.setProperty("--d", ((i % 4) * 0.07).toFixed(2) + "s"); });
  $$(".people svg").forEach(function (s, i) { s.style.setProperty("--i", i); });
  var seen = null;
  if ("IntersectionObserver" in window) {
    seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        $$("[data-count]", en.target).forEach(countUp);
        seen.unobserve(en.target);
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -6% 0px" });
    $$("[data-fade], [data-card], .t-item").forEach(function (el) { seen.observe(el); });
  } else {
    $$("[data-fade], [data-card], .t-item").forEach(function (el) { el.classList.add("in"); });
    $$("[data-count]").forEach(countUp);
  }

  /* ---------- Hero chart: scrub along the curve ---------- */
  var chart = $("#hero-chart");
  if (chart) {
    var X0 = 40, X1 = 460, Y0 = 250, YT = 40;
    var visits = function (t) { return 1000 + 14000 * Math.pow(t, 1.75); };
    var px = function (t) { return X0 + t * (X1 - X0); };
    var py = function (t) { return Y0 - (visits(t) / 15000) * (Y0 - YT); };
    var d = "";
    for (var i = 0; i <= 60; i++) { var t = i / 60; d += (i ? "L" : "M") + px(t).toFixed(1) + " " + py(t).toFixed(1); }
    $("#hc-line").setAttribute("d", d);
    $("#hc-area").setAttribute("d", d + "L" + X1 + " " + Y0 + "L" + X0 + " " + Y0 + "Z");
    var ps = $(".pt-start", chart); ps.setAttribute("cy", py(0).toFixed(1));
    var cross = $("#hc-cross"), vline = $("#hc-vline"), dot = $("#hc-dot"), val = $("#hc-val"), mult = $("#hc-mult");
    var touched = false, cur = 0;
    var show = function (t) {
      cur = clamp(t, 0, 1);
      cross.setAttribute("opacity", "1");
      var x = px(cur), y = py(cur);
      vline.setAttribute("d", "M" + x.toFixed(1) + " 30V" + Y0);
      dot.setAttribute("cx", x.toFixed(1)); dot.setAttribute("cy", y.toFixed(1));
      var v = visits(cur);
      val.textContent = cur > 0.985 ? "15,000+" : fmt(Math.round(v / 50) * 50);
      mult.textContent = (v / 1000).toFixed(1) + "x";
    };
    var fromEvent = function (e) {
      var r = chart.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width * 480;
      show((x - X0) / (X1 - X0));
    };
    chart.addEventListener("pointermove", function (e) { touched = true; fromEvent(e); });
    chart.addEventListener("pointerdown", function (e) { touched = true; fromEvent(e); });
    chart.setAttribute("tabindex", "0");
    chart.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { touched = true; show(cur + 0.05); e.preventDefault(); }
      if (e.key === "ArrowLeft") { touched = true; show(cur - 0.05); e.preventDefault(); }
    });
    show(0); cross.setAttribute("opacity", "0");
    // one gentle demo sweep after the line has drawn, unless the visitor is already playing with it
    var instr = $(".instrument");
    if (instr && !reduce && "IntersectionObserver" in window) {
      var once = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return;
        once.disconnect();
        setTimeout(function () {
          var t0 = null;
          (function step(ts) {
            if (touched) return;
            if (t0 === null) t0 = ts;
            var k = clamp((ts - t0) / 2600, 0, 1);
            show(1 - Math.pow(1 - k, 2.2));
            if (k < 1) window.requestAnimationFrame(step);
          })(performance.now());
        }, 2200);
      }, { threshold: 0.5 });
      once.observe(instr);
    } else { show(1); }
  }

  /* ---------- Cards: pointer spotlight ---------- */
  doc.addEventListener("pointermove", function (e) {
    var c = e.target.closest && e.target.closest(".spot");
    if (!c) return;
    var r = c.getBoundingClientRect();
    c.style.setProperty("--mx", (e.clientX - r.left) + "px");
    c.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });

  /* ---------- Magnetic buttons + custom cursor (fine pointers only) ---------- */
  if (fine && !reduce) {
    $$(".magnetic").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / r.width, dy = (e.clientY - (r.top + r.height / 2)) / r.height;
        b.style.transform = "translate(" + (dx * 12).toFixed(1) + "px," + (dy * 10).toFixed(1) + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
    var cur2 = doc.createElement("div"); cur2.className = "cursor"; cur2.setAttribute("aria-hidden", "true"); doc.body.appendChild(cur2);
    var mx = -100, my = -100, cx = -100, cy = -100;
    doc.addEventListener("pointermove", function (e) {
      mx = e.clientX; my = e.clientY; cur2.classList.add("on");
      var hot = e.target.closest && e.target.closest("a, button, input, select, textarea, label, [role=tab], svg[tabindex]");
      cur2.classList.toggle("big", !!hot);
    }, { passive: true });
    doc.addEventListener("pointerleave", function () { cur2.classList.remove("on"); });
    (function loop() {
      cx += (mx - cx) * 0.2; cy += (my - cy) * 0.2;
      cur2.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)";
      window.requestAnimationFrame(loop);
    })();
  }

  /* ---------- Dot grid (hero background) ---------- */
  var cv = $("#dots");
  if (cv && cv.getContext) {
    var ctx = cv.getContext("2d"), W = 0, H = 0, dpr = 1, SP = 30, dots = [], accent = "#5fd9aa", base = "#9db0a7", running = true;
    var pointer = { x: -999, y: -999 };
    var readColors = function () {
      var cs = getComputedStyle(root);
      accent = cs.getPropertyValue("--accent").trim() || accent;
      base = cs.getPropertyValue("--muted").trim() || base;
    };
    var resize = function () {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      for (var y = SP / 2; y < H; y += SP) for (var x = SP / 2; x < W; x += SP) dots.push({ x: x, y: y, ox: 0, oy: 0 });
      draw();
    };
    var draw = function () {
      ctx.clearRect(0, 0, W, H);
      var R = 130;
      for (var i = 0; i < dots.length; i++) {
        var p = dots[i], dx = p.x - pointer.x, dy = p.y - pointer.y, dist = Math.sqrt(dx * dx + dy * dy), near = dist < R;
        var tx = 0, ty = 0, k = 0;
        if (near && dist > 0.1) { k = 1 - dist / R; tx = (dx / dist) * k * 16; ty = (dy / dist) * k * 16; }
        p.ox += (tx - p.ox) * 0.14; p.oy += (ty - p.oy) * 0.14;
        ctx.globalAlpha = 0.16 + k * 0.75;
        ctx.fillStyle = k > 0.05 ? accent : base;
        ctx.beginPath(); ctx.arc(p.x + p.ox, p.y + p.oy, 1.1 + k * 1.6, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    readColors();
    new MutationObserver(function () { readColors(); draw(); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("resize", resize);
    resize();
    if (!reduce && fine) {
      var hero = $(".hero");
      doc.addEventListener("pointermove", function (e) { var r = cv.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; }, { passive: true });
      if ("IntersectionObserver" in window && hero) new IntersectionObserver(function (en) { running = en[0].isIntersecting; }, { threshold: 0 }).observe(hero);
      (function frame() { if (running && !doc.hidden) draw(); window.requestAnimationFrame(frame); })();
    }
  }

  /* ---------- Manifesto: words light up as you scroll ---------- */
  var scrub = $("#scrub");
  var scrubWords = [];
  if (scrub) {
    var text = scrub.textContent.trim().split(/\s+/);
    scrub.textContent = "";
    text.forEach(function (w, i) {
      var s = doc.createElement("span"); s.className = "sw"; s.textContent = w; scrub.appendChild(s);
      if (i < text.length - 1) scrub.appendChild(doc.createTextNode(" "));
      scrubWords.push(s);
    });
    if (reduce) scrub.classList.add("static");
  }

  /* ---------- Expertise tabs ---------- */
  $$("[data-tabs]").forEach(function (box) {
    var tabs = $$(".tab", box), panels = $$(".panel", box);
    function select(i, focus) {
      tabs.forEach(function (t, k) { t.setAttribute("aria-selected", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      panels.forEach(function (p, k) { p.hidden = k !== i; });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i); });
      t.addEventListener("keydown", function (e) {
        var n = tabs.length, k = i;
        if (e.key === "ArrowDown" || e.key === "ArrowRight") k = (i + 1) % n;
        else if (e.key === "ArrowUp" || e.key === "ArrowLeft") k = (i - 1 + n) % n;
        else if (e.key === "Home") k = 0; else if (e.key === "End") k = n - 1; else return;
        e.preventDefault(); select(k, true);
      });
    });
  });

  /* ---------- Approach (pinned scroll) ---------- */
  var flow = $("#flow"), stages = $$(".stage"), flowBack = $("#flow-back"), fbAnim = $("#fb-anim"), fbRun = false;
  var timeline = $("#timeline"), ticker = $(".ticker-track"), lastY = window.scrollY, anim = null;
  if (ticker && ticker.getAnimations) anim = ticker.getAnimations()[0];

  /* ---------- One scroll loop ---------- */
  var queued = false;
  function onScroll() {
    queued = false;
    var vh = window.innerHeight, y = window.scrollY;
    if (scrubWords.length && !reduce) {
      var r = scrub.getBoundingClientRect();
      var p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.3), 0, 1);
      var on = Math.round(p * scrubWords.length * 1.08);
      for (var i = 0; i < scrubWords.length; i++) scrubWords[i].classList.toggle("on", i < on);
    }
    if (flow) {
      var fr = flow.getBoundingClientRect();
      var pp = clamp((vh * 0.78 - fr.top) / (fr.height + vh * 0.1), 0, 1);
      if (window.matchMedia("(max-width:760px)").matches) pp = clamp((vh * 0.8 - fr.top) / (fr.height * 0.9), 0, 1);
      flow.style.setProperty("--ap", pp.toFixed(3));
      stages.forEach(function (s, k) { s.classList.toggle("on", pp > (k / 4) + 0.02 || reduce); });
      if (flowBack) {
        var done = pp > 0.97;
        flowBack.classList.toggle("on", done || reduce);
        if (fbAnim && !reduce && done !== fbRun) { fbRun = done; try { done ? fbAnim.beginElement() : fbAnim.endElement(); } catch (e) {} }
      }
    }
    if (timeline) {
      var tr = timeline.getBoundingClientRect();
      timeline.style.setProperty("--tp", clamp((vh * 0.62 - tr.top) / tr.height, 0, 1).toFixed(3));
    }
    if (anim && !reduce) {
      var v = Math.abs(y - lastY); lastY = y;
      anim.playbackRate = 1 + Math.min(v / 22, 5);
    }
  }
  window.addEventListener("scroll", function () { if (!queued) { queued = true; window.requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();
  if (anim && !reduce) setInterval(function () { if (anim.playbackRate > 1) anim.playbackRate = Math.max(1, anim.playbackRate - 0.4); }, 120);

  /* ---------- Open the assistant from any [data-open-chat] ---------- */
  $$("[data-open-chat]").forEach(function (b) {
    b.addEventListener("click", function () { if (!window.JPChat) return; if (b.classList.contains("dock-btn")) window.JPChat.toggle(); else window.JPChat.open(); });
  });

  /* ---------- Floating controls: home, menu dismissal ---------- */
  var home = $("#home-btn");
  if (home) home.addEventListener("click", function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  var toTop = $("#to-top");
  if (toTop) toTop.addEventListener("click", function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  var root = document.documentElement, menuBtn = $("#menu-toggle"), pop = $("#nav");
  function closeMenu() { if (!root.classList.contains("menu-open")) return; root.classList.remove("menu-open"); if (menuBtn) { menuBtn.setAttribute("aria-expanded", "false"); menuBtn.setAttribute("aria-label", "Open menu"); } }
  document.addEventListener("click", function (e) { if (pop && menuBtn && !pop.contains(e.target) && !menuBtn.contains(e.target)) closeMenu(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  var chatBtn = $(".dock-chat");
  if (chatBtn) document.addEventListener("click", function (e) { if (e.target.closest("[data-open-chat]")) closeMenu(); });
})();
