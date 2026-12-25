/* Question 3: a schematic of guided search. Two lanes share one time axis (grasp, move, drop). Top: today, random
   samples in a wide range around the human reference. Bottom: a model draws bounds just ahead of the hand, where this
   hand's own command should be, and the samples stay inside them. The slider sets samples per step; each lane keeps or
   loses the object. A deterministic toy, not data. */
(function () {
  const fig = document.getElementById("bdDemo"); if (!fig) return;
  const cv = fig.querySelector("canvas"), ctx = cv.getContext("2d"), slider = fig.querySelector("input[type=range]");
  const nOut = fig.querySelector(".v-bd-n"), sumOut = fig.querySelector(".v-bd-sum"), replay = fig.querySelector(".v-bd-replay");
  const NS = [1, 2, 4, 8, 16, 32, 64, 128, 256], S = 240, DUR = 6.5, RW = 0.7, TOL = 0.05, STEP = 0.025, WC = 0.6;
  const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, g = x => Math.exp(-x * x);
  const ref = t => 0.55 + 0.12 * Math.sin(t * 7.5) - 0.35 * sm((t - 0.38) / 0.25) + 0.08 * Math.sin(t * 14) * sm((t - 0.6) / 0.2);
  const need = t => ref(t) + 0.03 * Math.sin(t * 9) + 0.2 * sm((t - 0.28) / 0.15) * Math.sin(t * 6 + 0.4);      // this hand's own command
  const mc = t => need(t) + 0.02 * Math.sin(t * 11) + 0.07 * Math.sin(t * 9 + 1) * sm((t - 0.3) / 0.2);           // the model's guess
  const mw = t => 0.07 + 0.05 * g((t - 0.38) / 0.06) + 0.05 * g((t - 0.72) / 0.06);                               // and its bounds
  function hash(a, b, c) { let h = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  const cand = (lane, s, i) => { const t = s / (S - 1); if (lane === 1 && i === 0) return mc(t); const u = hash(s, i, lane + 1) * 2 - 1; return lane === 0 ? ref(t) + u * RW : mc(t) + u * mw(t); };
  function run(lane, N) {
    let h = need(0); const H = []; let lost = -1;
    for (let s = 0; s < S; s++) { const t = s / (S - 1); let best = h, bc = 1e9;
      for (let i = 0; i < N; i++) { const c = cand(lane, s, i), k = Math.abs(c - need(t)) + WC * Math.abs(c - h); if (k < bc) { bc = k; best = c; } }
      h += Math.max(-STEP, Math.min(STEP, best - h)); H.push(h);
      if (lane === 0 && lost < 0 && Math.abs(h - need(t)) > (t < 0.35 ? 0.15 : TOL)) lost = s; }   // inside the bounds the grasp holds   // before the grasp closes, a miss is not yet a drop; the hand keeps going after a drop
    // what is drawn: the random lane's hand jitters sharply step to step; the bounded one wanders softly inside its bounds
    // random lane: before a drop the hand peels away from where it should be, against the motion, so the drop is far from both lines
    let away = 0, sg = 1;
    if (lost >= 0) { const tl = lost / (S - 1); sg = need(Math.min(1, tl + 0.02)) < need(tl) ? 1 : -1; }
    const D = H.map((v, s) => { const t = s / (S - 1);
      if (lost >= 0 && lane === 0) away = sg * (0.17 * sm((s - (lost - 50)) / 50) + 0.08 * sm((s - lost) / 60));
      if (lane === 0) { const k = Math.floor(s / 3), a = (s % 3) / 3, z = j => (j % 2 ? 1 : -1) * (0.35 + hash(j, 7, 3)) * 0.05;   // sharp teeth
        return Math.max(0.08, Math.min(0.8, v + away + z(k) * (1 - a) + z(k + 1) * a)); }
      const k = Math.floor(s / 6), a = sm((s % 6) / 6), z = j => (hash(j, 5, 4) - 0.5) * 2 * 0.9 * mw(t);   // soft wander inside the bounds
      const w = v + z(k) * (1 - a) + z(k + 1) * a, b = 0.85 * mw(t); return Math.max(mc(t) - b, Math.min(mc(t) + b, w)); });   // the bounded hand never leaves the bounds, even when it drops
    if (lane === 0 && lost >= 0) {                          // mark the drop where the hand is clearly far from what it needs
      let k = lost, best = -1;                             // the first point where the gap passes 0.34, or else its widest point soon after the miss
      for (let j = lost; j <= Math.min(S - 1, lost + 80); j++) { const gp = Math.abs(D[j] - need(j / (S - 1))); if (gp > best) { best = gp; k = j; } if (gp >= 0.34) { k = j; break; } }
      lost = k; }
    return { H: D, lost };
  }
  let N = 16, R = null, t0 = performance.now(), W = 0, Hc = 0, dpr = 1;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function setN(i) {
    N = NS[i];
    R = [run(0, N), run(1, N)];
    nOut.innerHTML = N === 1 ? `1 <span class="v-bd-star" aria-hidden="true">★</span><b class="v-bd-goal">goal</b> · prediction only` : String(N);
    slider.setAttribute("aria-valuetext", N === 1 ? "1 sample per step" : N + " samples per step");
    sumOut.textContent = R[0].lost < 0
      ? "In this illustration, both searches keep the object."
      : "In this illustration, only the guided search keeps the object.";
    t0 = performance.now();
  }
  function sizeUp() { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; Hc = W < 560 ? 330 : 380; cv.style.height = Hc + "px"; cv.width = Math.round(W * dpr); cv.height = Math.round(Hc * dpr); }
  const css = n => getComputedStyle(fig).getPropertyValue(n).trim();
  function draw(now) {
    if (cv.clientWidth !== W || Math.min(2, devicePixelRatio || 1) !== dpr) sizeUp();   // follow the canvas's real size (window resize, zoom, late layout)
    const C = { ink2: css("--ink2"), ink: css("--ink"), ink3: css("--ink3"), rule: css("--rule"), warm: css("--warm"), lost: css("--lost"), hand: css("--hand"), panel: css("--panel") };
    const mono = getComputedStyle(fig).getPropertyValue("--mono") || "monospace";
    const prog = reduce ? 1 : Math.max(0, Math.min(1, (now - t0) / 1000 / DUR)), sNow = Math.floor(prog * (S - 1));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, Hc);
    const L = W < 560 ? 8 : 14, Rm = W < 560 ? 64 : 96, top = 30, laneH = (Hc - top - 10) / 2;
    const X = t => L + t * (W - L - Rm), lo = -0.23, hi = 0.95;
    // phases
    ctx.font = `11px ${mono}`; ctx.fillStyle = C.ink3; ctx.textAlign = "center";
    [["grasp", 0.15], ["move", 0.5], ["drop", 0.85]].forEach(([n, t]) => ctx.fillText(n, X(t), 16));
    ctx.fillStyle = C.rule; ctx.globalAlpha = 0.35; ctx.fillRect(X(0.33), top - 6, X(0.68) - X(0.33), Hc - top); ctx.globalAlpha = 1;
    for (let lane = 0; lane < 2; lane++) {
      const y0 = top + lane * laneH, Y = v => y0 + 10 + (1 - (v - lo) / (hi - lo)) * (laneH - 24), res = R[lane];
      const path = (fn, a, b) => { ctx.beginPath(); for (let s = a; s <= b; s++) { const t = s / (S - 1), x = X(t), y = Y(fn(t, s)); s === a ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } };
      if (lane === 1) { ctx.strokeStyle = C.rule; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(L, y0 - 2); ctx.lineTo(W - 4, y0 - 2); ctx.stroke(); }
      // where samples may land
      if (lane === 0) { ctx.fillStyle = C.ink3; ctx.globalAlpha = 0.06; ctx.beginPath();
        for (let s = 0; s < S; s++) { const t = s / (S - 1); ctx.lineTo(X(t), Y(Math.min(hi, ref(t) + RW))); }
        for (let s = S - 1; s >= 0; s--) { const t = s / (S - 1); ctx.lineTo(X(t), Y(Math.max(lo, ref(t) - RW))); }
        ctx.fill(); ctx.globalAlpha = 1; }
      else { const head = Math.min(S - 1, sNow + 22);                            // the model draws its bounds a little ahead of the hand
        ctx.fillStyle = C.warm; ctx.globalAlpha = 0.13; ctx.beginPath();
        for (let s = 0; s <= head; s++) { const t = s / (S - 1); ctx.lineTo(X(t), Y(mc(t) + mw(t))); }
        for (let s = head; s >= 0; s--) { const t = s / (S - 1); ctx.lineTo(X(t), Y(mc(t) - mw(t))); }
        ctx.fill(); ctx.globalAlpha = 0.85; ctx.strokeStyle = C.warm; ctx.lineWidth = 1.3;
        path(t => mc(t) + mw(t), 0, head); ctx.stroke(); path(t => mc(t) - mw(t), 0, head); ctx.stroke(); ctx.globalAlpha = 1;
        if (prog < 1) { const th = head / (S - 1); [1, -1].forEach(sg => { ctx.fillStyle = C.warm; ctx.beginPath(); ctx.arc(X(th), Y(mc(th) + sg * mw(th)), 3, 0, 7); ctx.fill(); }); } }
      // lane heading
      ctx.textAlign = "left"; ctx.font = `600 10.5px ${mono}`; const tag = lane === 0 ? "TODAY" : "GOAL", tw = ctx.measureText(tag).width;
      ctx.strokeStyle = lane === 0 ? C.ink3 : C.warm; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(L + 2, y0 + 4, tw + 14, 17, 8.5) : ctx.rect(L + 2, y0 + 4, tw + 14, 17); ctx.stroke();
      ctx.fillStyle = lane === 0 ? C.ink3 : C.warm; ctx.fillText(tag, L + 9, y0 + 16.5);
      ctx.font = `12px ${mono}`; ctx.fillStyle = C.ink2;
      ctx.fillText(lane === 0 ? (W < 560 ? "random samples" : "random samples around the human") : (W < 560 ? "inside the model's bounds" : "samples inside the bounds a model draws"), L + tw + 24, y0 + 16.5);
      // the human reference and what this hand needs
      ctx.setLineDash([5, 4]); ctx.strokeStyle = C.ink3; ctx.lineWidth = 1.4; path(ref, 0, S - 1); ctx.stroke(); ctx.setLineDash([]);
      ctx.setLineDash([1.5, 3]); ctx.strokeStyle = C.hand; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.4; path(need, 0, S - 1); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      // the robot hand so far
      const end = sNow, cut = res.lost >= 0 ? Math.min(sNow, res.lost) : end;
      ctx.strokeStyle = C.hand; ctx.lineWidth = 2.6; ctx.lineJoin = lane === 0 ? "miter" : "round"; ctx.miterLimit = 6; path((t, s) => res.H[s], 0, cut); ctx.stroke();
      if (end > cut) { ctx.strokeStyle = C.lost; ctx.globalAlpha = 0.7; ctx.lineWidth = 2; path((t, s) => res.H[s], cut, end); ctx.stroke(); ctx.globalAlpha = 1; }
      // this step's samples (and a short fading trail)
      if (prog < 1) for (let k = 0; k < 6; k++) { const s = sNow - k * 3; if (s < 0) break;
        const n = Math.min(N, 48); ctx.fillStyle = lane === 0 ? C.ink3 : C.warm; ctx.globalAlpha = (1 - k / 6) * 0.75;
        for (let i = 0; i < n; i++) { const v = cand(lane, s, i); if (v < lo || v > hi) continue; ctx.beginPath(); ctx.arc(X(s / (S - 1)) + (hash(s, i, 9) - 0.5) * 6, Y(v), 2, 0, 7); ctx.fill(); } }
      ctx.globalAlpha = 1;
      // the hand's head, and the outcome
      const lostNow = res.lost >= 0 && sNow >= res.lost, hx = X(end / (S - 1)), hy = Y(res.H[end]);
      if (lostNow) { const lx = X(res.lost / (S - 1)), ly = Y(res.H[res.lost]);          // where the object was dropped
        ctx.fillStyle = C.panel; ctx.strokeStyle = C.lost; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(lx, ly, 6, 0, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(lx - 3.5, ly - 3.5); ctx.lineTo(lx + 3.5, ly + 3.5); ctx.moveTo(lx + 3.5, ly - 3.5); ctx.lineTo(lx - 3.5, ly + 3.5); ctx.stroke();
        ctx.font = `11px ${mono}`; ctx.fillStyle = C.lost; ctx.textAlign = "right"; ctx.fillStyle = C.panel; ctx.globalAlpha = 0.85; const tw2 = ctx.measureText("dropped").width; ctx.fillRect(lx - 11 - tw2 - 3, ly - 8, tw2 + 6, 15); ctx.globalAlpha = 1; ctx.fillStyle = C.lost; ctx.fillText("dropped", lx - 11, ly + 4); }
      if (prog < 1 || !lostNow) { ctx.lineWidth = 2.4; ctx.fillStyle = C.panel; ctx.strokeStyle = lostNow ? C.lost : C.hand; ctx.beginPath(); ctx.arc(hx, hy, 5, 0, 7); ctx.fill(); ctx.stroke(); }
      ctx.textAlign = "left"; ctx.font = `600 12px ${mono}`;
      ctx.textAlign = "left"; const done = prog >= 1 || lostNow, okTxt = W < 560 ? "kept" : "object kept", lostTxt = W < 560 ? "lost" : "object lost";
      ctx.fillStyle = !done ? C.ink3 : lostNow ? C.lost : C.hand;
      ctx.fillText(!done ? "…" : lostNow ? lostTxt : okTxt, W - Rm + 10, y0 + laneH / 2 + 4);
      ctx.font = `11px ${mono}`; ctx.fillStyle = C.ink3; ctx.fillText(lane === 0 ? (W < 560 ? "random" : "random") : (W < 560 ? "bounded" : "in bounds"), W - Rm + 10, y0 + laneH / 2 - 12);
    }
    if (!reduce && (now - t0) / 1000 > DUR + 1.6) t0 = now;
    if (onScreen) requestAnimationFrame(draw); else running = false;
  }
  slider.max = NS.length - 1; slider.value = 0;   // opens on the goal: one sample, the model's guess alone
  slider.addEventListener("input", () => setN(+slider.value));
  replay.addEventListener("click", () => { t0 = performance.now(); });
  let onScreen = false, running = false;
  new IntersectionObserver(es => { onScreen = es[0].isIntersecting; if (onScreen && !running) { running = true; requestAnimationFrame(draw); } }).observe(cv);
  setN(+slider.value); sizeUp(); addEventListener("resize", sizeUp); if (window.ResizeObserver) new ResizeObserver(sizeUp).observe(fig);
  running = true; requestAnimationFrame(draw);
})();
