/* Research direction page: three small canvas drawings, all schematic.
   1. search: random samples around a human reference drift over grasp -> move -> drop; samples guided by a hand model stay.
   3. cost: the question as a plot, grasp kept vs samples per frame, random vs guided (a hypothesis, drawn dashed).
   Each canvas draws only while on screen; reduced motion shows the final frame. Colours follow the page theme. */
(function () {
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const body = document.body;
  let C = {};
  function colors() {
    const cs = getComputedStyle(body), v = n => cs.getPropertyValue(n).trim();
    C = { ink: v("--ink"), ink2: v("--ink2"), ink3: v("--ink3"), rule: v("--rule"), rule2: v("--rule2"), accent: v("--accent"),
          warm: v("--warm"), lost: v("--lost"), panel: v("--panel"), panel2: v("--panel2"), mono: "11px 'JetBrains Mono', monospace" };
  }
  colors();
  let lastC = 0;

  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function gauss(r) { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function alpha(hex, a) {
    if (!hex) return `rgba(0,0,0,${a})`;
    if (hex.startsWith("#")) { let h = hex.slice(1); if (h.length === 3) h = h.split("").map(c => c + c).join(""); const n = parseInt(h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
    return hex;
  }

  // a canvas that keeps its backing store at the device pixel ratio and redraws on resize / theme change / while visible
  function stage(canvas, draw, period) {
    const ctx = canvas.getContext("2d");
    let W = 0, H = 0, on = false, t0 = performance.now(), raf = 0;
    function size() {
      const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    function frame(now) {
      const t = reduce ? 1 : ((now - t0) % period) / period;
      if (!C.accent || now - lastC > 500) { colors(); lastC = now; }
      ctx.clearRect(0, 0, W, H); draw(ctx, W, H, t);
      if (on && !reduce) raf = requestAnimationFrame(frame);
    }
    function start() { if (!raf) raf = requestAnimationFrame(frame); }
    size();
    new ResizeObserver(() => { size(); frame(performance.now()); }).observe(canvas);
    new IntersectionObserver(es => { on = es[0].isIntersecting; if (on) { raf = 0; start(); } else { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);
    return { redraw: () => frame(performance.now()) };
  }

  /* ------------------------------------------------------------------ 1. search */
  const N = 150, PH = [[0, .3, "grasp"], [.3, .74, "move"], [.74, 1, "drop"]], TOL = 0.085;
  const ref = k => { const x = k / (N - 1); return 0.5 + 0.2 * Math.sin(Math.PI * 2 * 0.85 * x + 0.3) + 0.07 * Math.sin(Math.PI * 2 * 2.4 * x + 1.1); };
  function run(mode) {
    const r = rng(mode === "rand" ? 7 : 11), path = [], cand = [];
    let d = 0;
    for (let k = 0; k < N; k++) {
      const x = k / (N - 1);
      if (mode === "rand") { d = d + gauss(r) * 0.006 + (x > 0.32 ? 0.0032 : 0) ; }
      else d = 0.82 * d + gauss(r) * 0.004;
      path.push(ref(k) + d);
      const M = mode === "rand" ? 22 : 8, sd = mode === "rand" ? 0.085 : 0.022, cs = [];
      for (let m = 0; m < M; m++) cs.push([gauss(r) * (mode === "rand" ? 1.6 : 0.6), ref(k) + d + gauss(r) * sd]);
      cand.push(cs);
    }
    let lost = -1;
    for (let k = 0; k < N; k++) if (Math.abs(path[k] - ref(k)) > TOL) { lost = k; break; }
    return { path, cand, lost };
  }
  const RUNS = { rand: run("rand"), prior: run("prior") };

  function drawSearch(mode) {
    const R = RUNS[mode];
    return (g, W, H, t) => {
      const padL = 6, padR = 6, padT = 22, padB = 10, w = W - padL - padR, h = H - padT - padB;
      const X = k => padL + (k / (N - 1)) * w, Y = v => padT + (1 - (v - 0.15) / 0.7) * h;
      const sweep = Math.min(1, t / 0.82), K = Math.max(1, Math.round(sweep * (N - 1)));
      // phases
      g.font = C.mono; g.textBaseline = "alphabetic";
      PH.forEach(([a, b, name], i) => {
        if (i % 2) { g.fillStyle = alpha(C.ink3, 0.05); g.fillRect(padL + a * w, padT, (b - a) * w, h); }
        g.fillStyle = C.ink3; g.textAlign = "center"; g.fillText(name, padL + (a + b) / 2 * w, 14);
      });
      // tolerance band around the reference
      g.beginPath();
      for (let k = 0; k < N; k++) g.lineTo(X(k), Y(ref(k) + TOL));
      for (let k = N - 1; k >= 0; k--) g.lineTo(X(k), Y(ref(k) - TOL));
      g.closePath(); g.fillStyle = alpha(C.accent, 0.12); g.fill();
      // reference
      g.setLineDash([5, 5]); g.lineWidth = 1.6; g.strokeStyle = C.ink2; g.beginPath();
      for (let k = 0; k < N; k++) g.lineTo(X(k), Y(ref(k)));
      g.stroke(); g.setLineDash([]);
      // candidate samples: the last few frames, fading
      for (let j = Math.max(0, K - 10); j <= K; j++) {
        const a = (1 - (K - j) / 11) * 0.75;
        g.fillStyle = mode === "rand" ? alpha(C.ink3, a * 0.8) : alpha(C.warm, a);
        R.cand[j].forEach(([dx, v]) => { g.beginPath(); g.arc(X(j) + dx * 2.2, Y(v), 2.1, 0, 7); g.fill(); });
      }
      // robot path, red once the object is lost
      g.lineWidth = 3; g.lineCap = "round"; g.lineJoin = "round";
      const split = R.lost >= 0 ? Math.min(R.lost, K) : K;
      g.strokeStyle = C.accent; g.beginPath(); for (let k = 0; k <= split; k++) g.lineTo(X(k), Y(R.path[k])); g.stroke();
      if (R.lost >= 0 && K > R.lost) { g.strokeStyle = C.lost; g.beginPath(); for (let k = R.lost; k <= K; k++) g.lineTo(X(k), Y(R.path[k])); g.stroke(); }
      // the hand now
      const hx = X(K), hy = Y(R.path[K]), bad = R.lost >= 0 && K >= R.lost;
      g.fillStyle = C.panel; g.strokeStyle = bad ? C.lost : C.accent; g.lineWidth = 2.5;
      g.beginPath(); g.arc(hx, hy, 5.5, 0, 7); g.fill(); g.stroke();
      // the outcome, at the end of the sweep
      if (sweep >= 1) {
        const msg = mode === "rand" ? "object lost mid-chain" : "object kept to the end";
        g.font = "500 12px 'JetBrains Mono', monospace"; const tw = g.measureText(msg).width;
        const bx = padL + 4, by = H - padB - 24;   // bottom left: under the grasp phase, where no line runs
        g.fillStyle = C.panel; g.strokeStyle = bad ? C.lost : C.accent; g.lineWidth = 1;
        rr(g, bx, by, tw + 18, 22, 11); g.fill(); g.stroke();
        g.fillStyle = bad ? C.lost : C.accent; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(msg, bx + 9, by + 11.5);
      }
    };
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  /* ------------------------------------------------------------------ 3. cost */
  function drawCost(g, W, H, t) {
    const L = 46, Rr = 14, T = 16, B = 40, w = W - L - Rr, h = H - T - B;
    const X = u => L + u * w, Y = v => T + (1 - v) * h;
    g.strokeStyle = C.rule; g.lineWidth = 1;
    g.beginPath(); g.moveTo(L, T); g.lineTo(L, T + h); g.lineTo(L + w, T + h); g.stroke();
    g.font = C.mono; g.fillStyle = C.ink3; g.textAlign = "center"; g.textBaseline = "top";
    ["4", "16", "64", "256"].forEach((s, i) => { const x = X(i / 3); g.fillText(s, x, T + h + 6); g.beginPath(); g.moveTo(x, T + h); g.lineTo(x, T + h + 3); g.stroke(); });
    g.fillText("samples per frame (log)", L + w / 2, T + h + 22);
    g.save(); g.translate(14, T + h / 2); g.rotate(-Math.PI / 2); g.textBaseline = "middle"; g.fillText("grasp kept", 0, 0); g.restore();
    g.textAlign = "right"; g.textBaseline = "middle"; g.fillText("100%", L - 6, Y(1)); g.fillText("0", L - 6, Y(0));
    const p = reduce ? 1 : Math.min(1, t / 0.6);
    const sig = (u, c) => 0.9 / (1 + Math.exp(-(u - c) * 11));
    [[0.78, C.ink3, "random"], [0.32, C.warm, "guided"]].forEach(([c, col, name]) => {
      g.strokeStyle = col; g.lineWidth = 2.4; g.setLineDash([7, 5]); g.beginPath();
      for (let k = 0; k <= 100 * p; k++) { const u = k / 100; g.lineTo(X(u), Y(sig(u, c))); }
      g.stroke(); g.setLineDash([]);
      if (p >= 1) {   // the name left of its own curve, at 75 %, clear of both lines
        const v = 0.75, u = c + Math.log(v / (0.9 - v)) / 11;
        g.fillStyle = col; g.font = "500 12px 'JetBrains Mono', monospace"; g.textAlign = "right"; g.textBaseline = "middle"; g.fillText(name, X(u) - 10, Y(v));
      }
    });
    if (p >= 1) {   // the gap the question asks about, at half the success
      const ya = Y(0.45), xa = X(0.32), xb = X(0.78);
      g.strokeStyle = C.ink2; g.lineWidth = 1.3; g.beginPath(); g.moveTo(xb - 4, ya); g.lineTo(xa + 4, ya); g.stroke();
      g.beginPath(); g.moveTo(xa + 10, ya - 5); g.lineTo(xa + 3, ya); g.lineTo(xa + 10, ya + 5); g.stroke();
      g.font = C.mono; g.fillStyle = C.ink2; g.textAlign = "center"; g.textBaseline = "top"; g.fillText("how many fewer?", (xa + xb) / 2, ya + 6);
    }
  }

  /* ------------------------------------------------------------------ the hand strip: pick an object */
  const hv = document.getElementById("handsVid");
  document.querySelectorAll(".v-pick button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".v-pick button").forEach(o => o.setAttribute("aria-pressed", String(o === b)));
    hv.poster = `assets/vision/hands_${b.dataset.v}.jpg`; hv.src = `assets/vision/hands_${b.dataset.v}.mp4`; hv.play().catch(() => {});
  }));

  /* ------------------------------------------------------------------ wiring */
  const stages = [];
  document.querySelectorAll(".v-search .v-panel").forEach(p => stages.push(stage(p.querySelector("canvas"), drawSearch(p.dataset.mode), 9000)));
  const cost = document.querySelector(".v-cost canvas"); if (cost) stages.push(stage(cost, drawCost, 6000));
  new MutationObserver(() => { colors(); stages.forEach(s => s.redraw()); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (document.fonts) document.fonts.ready.then(() => stages.forEach(s => s.redraw()));
})();
