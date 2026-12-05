(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- theme ---------- */
  $(".theme-btn").addEventListener("click", function () {
    var dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
  });

  /* ---------- nav ---------- */
  var btn = $(".menu-btn"), menu = $("#menu"), nav = $(".nav");
  btn.addEventListener("click", function () {
    var open = menu.classList.toggle("open");
    btn.setAttribute("aria-expanded", open);
  });
  menu.addEventListener("click", function (e) {
    if (e.target.tagName === "A") { menu.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); }
  });
  var onScroll = function () { nav.classList.toggle("scrolled", scrollY > 8); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  if ("IntersectionObserver" in window) {
    var links = {};
    $$("a", menu).forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && links[e.target.id]) {
          Object.keys(links).forEach(function (k) { links[k].classList.remove("active"); });
          links[e.target.id].classList.add("active");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    $$("section[id]").forEach(function (s) { spy.observe(s); });
    new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) Object.keys(links).forEach(function (k) { links[k].classList.remove("active"); });
    }, { rootMargin: "-45% 0px -50% 0px" }).observe($(".hero"));

    if (!reduce) {
      var rv = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); rv.unobserve(e.target); } });
      }, { rootMargin: "0px 0px -6% 0px" });
      $$(".case, .row, .head, .also li, .facts").forEach(function (el) {
        if (el.hidden) return;
        el.classList.add("reveal"); rv.observe(el);
      });
    }
  }
  $("#yr").textContent = new Date().getFullYear();

  /* ---------- hero: charging lane ---------- */
  (function lane() {
    var svg = $("#laneSvg"); if (!svg) return;
    var NS = "http://www.w3.org/2000/svg", padsG = $("#pads"), car = $("#car"), log = $("#laneLog"), count = $("#laneCount");
    var N = 8, RETRY = 4, pads = [];
    for (var i = 0; i < N; i++) {
      var cx = 52 + i * 60, g = document.createElementNS(NS, "g");
      g.setAttribute("class", "pad");
      var r = document.createElementNS(NS, "rect");
      r.setAttribute("x", cx - 22); r.setAttribute("y", 142); r.setAttribute("width", 44); r.setAttribute("height", 26); r.setAttribute("rx", 6);
      var k = document.createElementNS(NS, "path");
      k.setAttribute("class", "tick"); k.setAttribute("d", "M" + (cx - 7) + " 232l5 5 9-10");
      g.appendChild(r); g.appendChild(k); padsG.appendChild(g);
      pads.push({ g: g, cx: cx, state: "" });
    }
    var two = function (n) { return (n < 10 ? "0" : "") + n; };
    function frame(x) {                       // x = car's left edge
      var c = x + 37, done = 0;
      for (var i = 0; i < N; i++) {
        var p = pads[i], d = c - p.cx, s = "";
        if (d > 34) s = "ok";
        else if (d > -34) s = (i === RETRY && d < -4) ? "retry" : "on";
        if (s !== p.state) {
          p.state = s; p.g.setAttribute("class", "pad" + (s ? " " + s : ""));
          if (s === "retry") log.textContent = "pad " + two(i + 1) + " · packet lost, retrying";
          else if (s === "on") log.textContent = "pad " + two(i + 1) + " · challenge sent";
          else if (s === "ok") log.textContent = "pad " + two(i + 1) + " · response verified";
        }
        if (s === "ok") done++;
      }
      car.setAttribute("transform", "translate(" + x.toFixed(1) + " 136)");
      count.textContent = done + " / " + N + " verified";
    }
    if (reduce) { frame(250); return; }
    var T = 7200, HOLD = 1100, start = null, running = false, visible = true;
    function tick(ts) {
      if (!running) return;
      if (start === null) start = ts;
      var t = (ts - start) % (T + HOLD);
      frame(t < T ? -90 + (t / T) * 640 : 550);
      requestAnimationFrame(tick);
    }
    function set(on) { if (on && !running) { running = true; requestAnimationFrame(tick); } else if (!on) running = false; }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; set(visible && !document.hidden); }).observe(svg);
    } else set(true);
    document.addEventListener("visibilitychange", function () { set(visible && !document.hidden); });
  })();

  /* ---------- DyGRAV gate diagram ---------- */
  (function gate() {
    var svg = $("svg.gate"); if (!svg) return;
    var exps = $$(".g-exp", svg), wires = $$(".g-wire", svg), seq = [0, 1, 2, 1], step = 0;
    function show(i) {
      exps.forEach(function (e) { e.classList.toggle("on", +e.dataset.i === i); });
      wires.forEach(function (w) { w.classList.toggle("on", +w.dataset.i === i); });
    }
    show(1);
    if (reduce) return;
    setInterval(function () { if (!document.hidden) show(seq[step++ % seq.length]); }, 1500);
  })();

  /* ---------- role selector ---------- */
  (function roles() {
    var cases = $("#cases"); if (!cases) return;
    var DEFAULT = ["ev", "rag", "dygrav", "tox"];                                    // full tiles
    var ALSO = ["letters", "canids", "fids", "control", "anomaly", "spen", "face"];  // one-line rows
    var RELEVANT = {
      all: [],
      security: ["ev", "rag", "canids", "fids"],
      ml: ["rag", "dygrav", "tox", "letters"],
      research: ["dygrav", "ev", "tox", "canids"],
      software: ["dygrav", "ev", "control", "spen"]
    };
    var skillRows = $("#skillRows"), skillOrder = skillRows ? $$(".row", skillRows) : [];
    var LABEL = { security: "security", ml: "ML / AI", research: "research", software: "software" };
    var buttons = $$(".fit .seg button"), byId = {}, also = $("#also"), alsoById = {};
    $$(".case", cases).forEach(function (c) { byId[c.dataset.case] = c; });
    if (also) $$("li", also).forEach(function (li) { alsoById[li.dataset.also] = li; });

    function apply(role, push) {
      if (!RELEVANT[role]) role = "all";
      var rel = RELEVANT[role];
      buttons.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.role === role); });
      $$(".pitch").forEach(function (p) { p.hidden = p.dataset.pitch !== role; });
      // relevant items first, the rest keep their usual order
      var order = function (base) {
        return rel.filter(function (id) { return base.indexOf(id) >= 0; }).concat(base.filter(function (id) { return rel.indexOf(id) < 0; }));
      };
      order(DEFAULT).forEach(function (id) { cases.appendChild(byId[id]); });
      if (also) order(ALSO).forEach(function (id) { if (alsoById[id]) also.appendChild(alsoById[id]); });
      $$(".rel").forEach(function (n) { n.remove(); });
      rel.forEach(function (id) {
        if (!byId[id]) return;
        var tag = document.createElement("span"); tag.className = "rel"; tag.textContent = "Relevant";
        $(".case-meta", byId[id]).appendChild(tag);
      });
      // skills: matching groups move to the top, the rest keep their order
      var match = function (r) { return role !== "all" && r.dataset.roles.split(" ").indexOf(role) >= 0; };
      skillOrder.filter(match).concat(skillOrder.filter(function (r) { return !match(r); })).forEach(function (r) { skillRows.appendChild(r); });
      var subject = "Summer 2027 internship" + (role !== "all" ? " (" + LABEL[role] + ")" : "");
      $$("a[data-mail]").forEach(function (a) { a.href = "mailto:w10120702@usm.edu?subject=" + encodeURIComponent(subject); });
      root.dataset.role = role;
      if (push) {
        try {
          var u = new URL(location.href);
          if (role === "all") u.searchParams.delete("for"); else u.searchParams.set("for", role);
          history.replaceState(null, "", u.pathname + u.search + u.hash);
        } catch (e) {}
      }
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { apply(b.dataset.role, true); }); });
    var initial = "all";
    try { initial = new URLSearchParams(location.search).get("for") || "all"; } catch (e) {}
    if (initial !== "all") apply(initial, false);
  })();

  /* ---------- copy email ---------- */
  var copy = $("#copyMail");
  if (copy) copy.addEventListener("click", function () {
    var mail = copy.dataset.email, done = function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy email"; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(mail).then(done, function () { prompt("Copy this address:", mail); });
    else prompt("Copy this address:", mail);
  });
})();
