(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var NS = "http://www.w3.org/2000/svg";
  function svg(name, attrs, text) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  function html(name, cls, text) {
    var e = document.createElement(name);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- tabs ---------- */
  var tabs = $$('.tabs [role="tab"]');
  function openDemo(id, focus) {
    tabs.forEach(function (t) {
      var on = t.id === "tab-" + id;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      $("#" + t.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) t.focus();
    });
    if (id === "tox") renderCharts();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { openDemo(t.id.slice(4)); });
    t.addEventListener("keydown", function (e) {
      var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
      if (j === null) return;
      e.preventDefault();
      openDemo(tabs[(j + tabs.length) % tabs.length].id.slice(4), true);
    });
  });
  $$("[data-open-demo]").forEach(function (a) { a.addEventListener("click", function () { openDemo(a.dataset.openDemo); }); });

  /* ---------- tooltip ---------- */
  var tip = $("#tip");
  function showTip(build, x, y) {
    tip.textContent = ""; build(tip); tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - w - 8)) + "px";
    tip.style.top = Math.max(8, y - h - 12 < 8 ? y + 18 : y - h - 12) + "px";
  }
  function hideTip() { tip.hidden = true; }
  function tipRow(parent, color, value, label) {
    var p = html("div");
    if (color) { var k = html("i"); k.style.background = color; p.appendChild(k); }
    p.appendChild(html("b", "", value)); p.appendChild(document.createTextNode(" ")); p.appendChild(html("span", "", label));
    parent.appendChild(p);
  }
  addEventListener("scroll", hideTip, { passive: true });

  /* ---------- Tox21 data ---------- */
  var DATA = null, state = { assay: "NR-AhR", split: "scaffold", clf: "forest" }, unitsMode = "raw";
  var METHOD = { none: "No balancing", weights: "Class weights", undersample: "Undersampling", smoteenn: "SMOTEENN" };
  var LABELS = {
    assay: { "NR-AR": "NR-AR", "NR-AhR": "NR-AhR", "SR-MMP": "SR-MMP" },
    split: { scaffold: "New scaffolds", random: "Random split" },
    clf: { forest: "Random forest", logistic: "Logistic regression" }
  };
  var f3 = function (v) { return v.toFixed(3); };
  var signed = function (v) { return (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(3); };
  var cssVar = function (el, name) { return getComputedStyle(el).getPropertyValue(name).trim(); };

  fetch("data/tox21.json").then(function (r) { return r.json(); }).then(function (d) {
    DATA = d; buildUnits(); buildFilters(); renderCharts();
  }).catch(function () {
    var t = $("#toxTake"); if (t) t.textContent = "The results file could not be loaded. The full numbers are in the report linked above.";
  });

  /* ---------- unit chart: 144 models ---------- */
  function buildUnits() {
    var box = $("#units"); if (!box) return;
    box.textContent = "";
    DATA.methods.forEach(function (m, mi) {
      var mine = DATA.units.filter(function (u) { return u[0] === mi; }).sort(function (a, b) { return b[5] - a[5]; });
      var row = html("div", "u-row"), grid = html("div", "u-grid");
      grid.setAttribute("aria-hidden", "true");
      mine.forEach(function (u) { var c = html("i"); c.dataset.raw = u[5]; c.dataset.cal = u[6]; grid.appendChild(c); });
      row.appendChild(html("span", "", METHOD[m])); row.appendChild(grid); row.appendChild(html("em"));
      box.appendChild(row);
    });
    $$("[data-units]").forEach(function (b) {
      b.addEventListener("click", function () {
        unitsMode = b.dataset.units;
        $$("[data-units]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
        paintUnits();
      });
    });
    paintUnits();
  }
  function paintUnits() {
    var total = 0;
    $$("#units .u-row").forEach(function (row) {
      var bad = 0, cells = $$("i", row);
      cells.forEach(function (c) { var b = +c.dataset[unitsMode] > 1; c.classList.toggle("bad", b); if (b) bad++; });
      $("em", row).textContent = bad + "/" + cells.length;
      total += bad;
    });
    $("#unitsCount").textContent = total + " of " + DATA.units.length;
    $("#unitsText").textContent = unitsMode === "raw" ? "models are worse than guessing the base rate" : "are worse once calibrated on held-out data";
  }

  /* ---------- explorer ---------- */
  function buildFilters() {
    $$("#toxFilters [data-filter]").forEach(function (seg) {
      var key = seg.dataset.filter, opts = key === "assay" ? DATA.assays : key === "split" ? DATA.splits : DATA.clfs;
      opts.forEach(function (o) {
        var b = html("button", "", LABELS[key][o]);
        b.type = "button"; b.setAttribute("aria-pressed", state[key] === o);
        b.addEventListener("click", function () {
          state[key] = o;
          $$("button", seg).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
          renderCharts();
        });
        seg.appendChild(b);
      });
    });
    var tb = $("#toxTableBtn"), tw = $("#toxTable");
    tb.addEventListener("click", function () {
      tw.hidden = !tw.hidden;
      tb.setAttribute("aria-expanded", !tw.hidden);
      tb.textContent = tw.hidden ? "Show as table" : "Hide table";
    });
    if ("ResizeObserver" in window) {
      var last = 0;
      new ResizeObserver(function () {
        var w = $("#chartAP").clientWidth;
        if (w && Math.abs(w - last) > 4) { last = w; renderCharts(); }
      }).observe($("#chartAP"));
    }
  }
  function ticks(lo, hi) {
    var span = hi - lo, steps = [0.01, 0.02, 0.05, 0.1, 0.2], step = steps[steps.length - 1];
    for (var i = 0; i < steps.length; i++) if (span / steps[i] <= 6) { step = steps[i]; break; }
    var a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step, out = [];
    for (var v = a; v <= b + 1e-9; v += step) out.push(+v.toFixed(4));
    return out;
  }
  function frame(host, W, rows, opts) {
    host.textContent = "";
    var ML = W < 420 ? 100 : 122, MR = opts.right, MT = opts.top, RH = 46, MB = 26, H = MT + rows * RH + MB;
    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, width: W, height: H, role: "img", "aria-label": opts.label });
    var tk = ticks(opts.lo, opts.hi), lo = tk[0], hi = tk[tk.length - 1];
    var x = function (v) { return ML + (v - lo) / (hi - lo) * (W - ML - MR); };
    tk.forEach(function (t, i) {
      s.appendChild(svg("line", { class: "grid", x1: x(t), x2: x(t), y1: MT, y2: MT + rows * RH }));
      if (W >= 420 || i % 2 === 0 || tk.length <= 4) s.appendChild(svg("text", { x: x(t), y: H - 8, "text-anchor": "middle" }, t.toFixed(2)));
    });
    host.appendChild(s);
    return { s: s, x: x, ML: ML, MR: MR, MT: MT, RH: RH, W: W, H: H, y: function (i) { return MT + i * RH + RH / 2; } };
  }
  function hit(c, i, label, build) {
    var r = svg("rect", { class: "hit", x: 0, y: c.MT + i * c.RH + 2, width: c.W, height: c.RH - 4, rx: 8, tabindex: 0, role: "img", "aria-label": label });
    r.addEventListener("pointermove", function (e) { showTip(build, e.clientX, e.clientY); });
    r.addEventListener("pointerleave", hideTip);
    r.addEventListener("focus", function () { var b = r.getBoundingClientRect(); showTip(build, b.left + b.width / 2, b.top); });
    r.addEventListener("blur", hideTip);
    c.s.insertBefore(r, c.s.firstChild);
  }
  function renderCharts() {
    if (!DATA) return;
    var hostA = $("#chartAP"), hostB = $("#chartBrier");
    if (!hostA || !hostA.clientWidth) return;           // panel hidden
    var cell = DATA.summary[state.assay + "|" + state.split + "|" + state.clf], ms = DATA.methods;
    var W = Math.max(280, Math.round(hostA.clientWidth));
    var c1 = cssVar(hostA, "--series-1"), c2 = cssVar(hostA, "--series-2");
    var where = LABELS.assay[state.assay] + ", " + LABELS.split[state.split].toLowerCase() + ", " + LABELS.clf[state.clf].toLowerCase();

    /* chart A: average precision, dot and whisker */
    var lo = 1, hi = 0;
    ms.forEach(function (m) { lo = Math.min(lo, cell[m].ap[0] - cell[m].ap[1]); hi = Math.max(hi, cell[m].ap[0] + cell[m].ap[1]); });
    var A = frame(hostA, W, ms.length, { lo: Math.max(0, lo - 0.01), hi: Math.min(1, hi + 0.01), top: 8, right: W < 420 ? 62 : 96, label: "Average precision by balancing method for " + where });
    var base = cell.none.ap[0];
    A.s.appendChild(svg("line", { class: "ref", x1: A.x(base), x2: A.x(base), y1: A.y(0), y2: A.MT + ms.length * A.RH }));
    ms.forEach(function (m, i) {
      var v = cell[m], y = A.y(i), d = v.ap[0] - base;
      A.s.appendChild(svg("text", { class: "lbl", x: 0, y: y + 4 }, METHOD[m]));
      A.s.appendChild(svg("line", { class: "whisk", x1: A.x(v.ap[0] - v.ap[1]), x2: A.x(v.ap[0] + v.ap[1]), y1: y, y2: y }));
      A.s.appendChild(svg("circle", { class: "d1", cx: A.x(v.ap[0]), cy: y, r: 6 }));
      A.s.appendChild(svg("text", { class: "val", x: W - A.MR + 12, y: m === "none" ? y + 4 : y - 2 }, f3(v.ap[0])));
      if (m !== "none") A.s.appendChild(svg("text", { class: "dlt", x: W - A.MR + 12, y: y + 13 }, signed(d)));
      hit(A, i, METHOD[m] + ": average precision " + f3(v.ap[0]) + " plus or minus " + f3(v.ap[1]) + ", ROC AUC " + f3(v.roc[0]) + ", recall in the top 10 percent " + f3(v.r10[0]), function (t) {
        t.appendChild(html("div", "", METHOD[m]));
        tipRow(t, c1, f3(v.ap[0]) + " ± " + f3(v.ap[1]), "average precision");
        tipRow(t, null, f3(v.roc[0]), "ROC AUC");
        tipRow(t, null, f3(v.r10[0]), "recall in the top 10%");
        if (m !== "none") tipRow(t, null, signed(d), "vs no balancing");
      });
    });

    /* chart B: Brier score, raw to calibrated dumbbell */
    var bhi = cell.none.brier_const;
    ms.forEach(function (m) { bhi = Math.max(bhi, cell[m].brier_raw[0], cell[m].brier_cal[0]); });
    var B = frame(hostB, W, ms.length, { lo: 0, hi: bhi * 1.06, top: 22, right: W < 420 ? 62 : 118, label: "Brier score before and after calibration by balancing method for " + where });
    var ref = cell.none.brier_const, rx = B.x(ref);
    B.s.appendChild(svg("line", { class: "ref", x1: rx, x2: rx, y1: B.MT - 4, y2: B.MT + ms.length * B.RH }));
    B.s.appendChild(svg("text", { class: "reflbl", x: Math.max(B.ML + 46, Math.min(rx, W - B.MR - 46)), y: 12, "text-anchor": "middle" }, "base-rate guess " + f3(ref)));
    ms.forEach(function (m, i) {
      var v = cell[m], y = B.y(i), raw = v.brier_raw[0], cal = v.brier_cal[0];
      B.s.appendChild(svg("text", { class: "lbl", x: 0, y: y + 4 }, METHOD[m]));
      B.s.appendChild(svg("line", { class: "link", x1: B.x(raw), x2: B.x(cal), y1: y, y2: y }));
      B.s.appendChild(svg("circle", { class: "d2", cx: B.x(raw), cy: y, r: 6 }));
      B.s.appendChild(svg("circle", { class: "d1", cx: B.x(cal), cy: y, r: 6 }));
      B.s.appendChild(svg("text", { class: "val", x: W - B.MR + 12, y: y + 4 }, W < 420 ? f3(cal) : f3(raw) + " → " + f3(cal)));
      hit(B, i, METHOD[m] + ": Brier score " + f3(raw) + " raw, " + f3(cal) + " after calibration. Base-rate guess " + f3(ref), function (t) {
        t.appendChild(html("div", "", METHOD[m]));
        tipRow(t, c2, f3(raw), "raw (" + (raw / ref).toFixed(2) + "× the base-rate guess)");
        tipRow(t, c1, f3(cal), "after calibration (" + (cal / ref).toFixed(2) + "×)");
        tipRow(t, null, f3(ref), "base-rate guess");
      });
    });

    /* takeaway */
    var worst = ms.slice(1).reduce(function (a, m) { return cell[m].brier_raw[0] > cell[a].brier_raw[0] ? m : a; }, ms[1]);
    var wv = cell[worst], wd = cell.weights.ap[0] - base, take = $("#toxTake");
    take.textContent = "";
    take.appendChild(html("b", "", LABELS.assay[state.assay] + " · " + LABELS.split[state.split].toLowerCase() + " · " + LABELS.clf[state.clf].toLowerCase() + ". "));
    take.appendChild(document.createTextNode(
      "Class weights moved average precision by " + signed(wd) + ", against a seed-to-seed spread of ±" + f3(cell.weights.ap[1]) + ". " +
      "Raw " + METHOD[worst].toLowerCase() + " probabilities scored " + f3(wv.brier_raw[0]) + ", " +
      (wv.brier_raw[0] > ref ? "worse than" : "better than") + " the base-rate guess (" + f3(ref) + "). After calibration: " + f3(wv.brier_cal[0]) + "."));

    /* table twin */
    var tw = $("#toxTable"), table = html("table"), head = html("tr");
    ["Method", "Avg precision", "± SD", "ROC AUC", "Recall @10%", "Brier raw", "Brier calibrated", "Base-rate Brier"].forEach(function (h) { head.appendChild(html("th", "", h)); });
    table.appendChild(head);
    ms.forEach(function (m) {
      var v = cell[m], tr = html("tr");
      [METHOD[m], f3(v.ap[0]), f3(v.ap[1]), f3(v.roc[0]), f3(v.r10[0]), f3(v.brier_raw[0]), f3(v.brier_cal[0]), f3(v.brier_const)].forEach(function (x) { tr.appendChild(html("td", "", x)); });
      table.appendChild(tr);
    });
    tw.textContent = ""; tw.appendChild(table);
  }
  // series colours change with the theme, so tooltips re-read them on the next render
  new MutationObserver(function () { renderCharts(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* ---------- Paillier demo ---------- */
  (function phe() {
    var box = $("#phe"); if (!box) return;
    var meta = $("#pheMeta");
    if (typeof BigInt === "undefined" || !window.Paillier || !window.crypto) { meta.textContent = "This demo needs a browser with BigInt support."; return; }
    var P = window.Paillier, keys = null, devs = $$(".phe-dev", box), cts = [null, null, null], genMs = 0;
    var hex = function (c) { return "0x" + c.toString(16); };
    var val = function (i) { return parseInt($("input", devs[i]).value, 10); };
    var dec = function (n) { return (n / 100).toFixed(2); };

    function encryptOne(i) {
      cts[i] = P.encrypt(keys.pub, BigInt(val(i)));
      $("output", devs[i]).textContent = dec(val(i));
      $("code", devs[i]).textContent = hex(cts[i]);
    }
    function aggregate() {
      var t0 = performance.now();
      var agg = P.add(keys.pub, cts[0], cts[1], cts[2]);
      var sum = Number(P.decrypt(keys.priv, agg));
      var ms = performance.now() - t0, plain = val(0) + val(1) + val(2), ok = sum === plain;
      $("#pheAgg").textContent = hex(agg);
      $("#pheSum").textContent = dec(sum);
      var parts = [0, 1, 2].map(function (i, k) { var v = val(i); return (k === 0 ? (v < 0 ? "−" : "") : (v < 0 ? " − " : " + ")) + dec(Math.abs(v)); }).join("");
      var chk = $("#pheCheck");
      chk.textContent = (ok ? "matches " : "does not match ") + parts;
      chk.classList.toggle("bad", !ok);
      $("#pheAvg").textContent = "Average update: " + (sum / 300).toFixed(3);
      meta.textContent = keys.pub.bits + "-bit key generated in " + genMs.toFixed(0) + " ms · combined and decrypted in " + ms.toFixed(1) + " ms";
    }
    function newKeys() {
      var t0 = performance.now();
      keys = P.generateKeys(256);
      genMs = performance.now() - t0;
      [0, 1, 2].forEach(encryptOne); aggregate();
    }
    devs.forEach(function (d, i) { $("input", d).addEventListener("input", function () { encryptOne(i); aggregate(); }); });
    $("#pheKeys").addEventListener("click", newKeys);
    $("#pheRand").addEventListener("click", function () {
      devs.forEach(function (d, i) { $("input", d).value = Math.round(Math.random() * 200 - 100); encryptOne(i); });
      aggregate();
    });
    newKeys();
  })();

  /* ---------- CAN bus attack lab ---------- */
  (function can() {
    var rowsEl = $("#canRows"); if (!rowsEl) return;
    var panel = $("#panel-can"), what = $("#canWhat"), pauseBtn = $("#canPause");
    var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var WINDOW = 1500, FPS = 1500, TICK = 350, TARGET = 0x1a4, SCALE = 25;
    var mode = "normal", paused = reduce, ids = [], counts = {}, last = [];
    var TAG = { dos: "flood", fuzzy: "fuzzed", spoof: "spoofed" };
    var TEXT = {
      normal: ["Normal traffic.", " Hundreds of different IDs take turns and no single one dominates. All three meters stay near zero."],
      dos: ["DoS flood.", " The attacker spams ID 0x000. On a CAN bus the lowest ID always wins the right to send, so real messages are pushed back."],
      fuzzy: ["Fuzzing.", " Random IDs with random data, including IDs no real component uses, sent to provoke unexpected behaviour."],
      spoof: ["Spoofing.", " The attacker sends frames under a real component's ID (0x1A4 here) with altered data, to impersonate it."]
    };
    var rnd = function (n) { return Math.floor(Math.random() * n); };
    var hx = function (n, w) { var s = n.toString(16).toUpperCase(); while (s.length < w) s = "0" + s; return s; };

    // Port of gen_stream() from the research code: random 9-bit IDs and payloads at about 1,500 frames a second.
    // dos: 15% of frames get ID 0. fuzzy: 20% get a random 11-bit ID and payload. spoof: 10% reuse one ID with byte 0 shifted.
    function frame() {
      var f = { id: rnd(512), d: [], dt: -Math.log(1 - Math.random()) * (1000 / FPS), alt: false }, i, r = Math.random();
      for (i = 0; i < 8; i++) f.d.push(rnd(256));
      if (mode === "dos" && r < 0.15) { f.id = 0; f.alt = true; }
      else if (mode === "fuzzy" && r < 0.20) { f.id = rnd(2048); for (i = 0; i < 8; i++) f.d[i] = rnd(256); f.alt = true; }
      else if (mode === "spoof" && r < 0.10) { f.id = TARGET; f.d[0] = (f.d[0] + 120) % 256; f.alt = true; }
      return f;
    }
    function generate(n) {
      for (var k = 0; k < n; k++) {
        var f = frame();
        ids.push(f.id); counts[f.id] = (counts[f.id] || 0) + 1;
        if (ids.length > WINDOW) { var old = ids.shift(); if (--counts[old] === 0) delete counts[old]; }
        last.push(f); if (last.length > 8) last.shift();
      }
    }
    function stats() {
      var top = 0, range = 0, k;
      for (k in counts) { if (counts[k] > top) top = counts[k]; if (+k >= 512) range += counts[k]; }
      var n = ids.length || 1;
      return { zero: (counts[0] || 0) / n * 100, range: range / n * 100, top: top / n * 100 };
    }
    function render() {
      rowsEl.textContent = "";
      last.forEach(function (f) {
        var p = html("p", f.alt ? "atk tagged" : "");
        if (f.alt) p.dataset.tag = TAG[mode] || "altered";
        p.appendChild(html("b", "", "0x" + hx(f.id, 3)));
        p.appendChild(html("span", "", f.d.map(function (b) { return hx(b, 2); }).join(" ")));
        p.appendChild(html("i", "", f.dt.toFixed(1) + " ms"));
        rowsEl.appendChild(p);
      });
      var s = stats();
      $$("#canMeters .meter").forEach(function (m) {
        var v = s[m.dataset.k];
        $("b", m).textContent = v.toFixed(1) + "%";
        $("i", m).style.width = Math.min(100, v / SCALE * 100) + "%";
      });
    }
    function setMode(m) {
      mode = m; ids = []; counts = {}; last = [];
      $$("#canMode button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === m); });
      what.textContent = ""; what.appendChild(html("b", "", TEXT[m][0])); what.appendChild(document.createTextNode(TEXT[m][1]));
      generate(WINDOW); render();
    }
    $$("#canMode button").forEach(function (b) { b.addEventListener("click", function () { setMode(b.dataset.mode); }); });
    function syncPause() { pauseBtn.textContent = paused ? "Play" : "Pause"; pauseBtn.setAttribute("aria-pressed", paused); }
    pauseBtn.addEventListener("click", function () { paused = !paused; syncPause(); });
    syncPause(); setMode("normal");
    setInterval(function () {
      if (paused || panel.hidden || document.hidden) return;
      generate(Math.round(FPS * TICK / 1000)); render();
    }, TICK);
  })();
})();
