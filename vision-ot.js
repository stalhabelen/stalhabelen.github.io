/* Interactive contact transport on a real recording (an AirPods case held in the fingers, frame 60): the person's
   contacts turn red, a robot hand starts at its IK pose (blue) and slides along the case onto its own pose on those
   contacts. Hands: Wuji 1, Wuji 2.2, Ruka, Inspire (the pose each settles into in physics under our retargeter's
   commands). Drag to turn, wheel or pinch to zoom, the slider scrubs the story, the step buttons jump to each phase.
   Data: assets/vision/ot/ap_<hand>.json + .bin (meshes and poses; ap_wuji also holds the object, the human hand and
   the print). three.js r128. */
(function () {
  const root0 = document.getElementById("otDemo");
  if (!root0 || !window.THREE) return;
  const T = THREE, canvas = root0.querySelector("canvas"), stage = root0.querySelector(".v-ot-stage");
  const gridEl = root0.querySelector(".v-ot-grid");
  const slider = root0.querySelector("input[type=range]"), playBtn = root0.querySelector(".v-ot-play"), humanBox = root0.querySelector("input[type=checkbox]");
  const NAMES = { human: "Human", wuji: "Wuji 1", wuji2: "Wuji 2.2", ruka: "Ruka", inspire: "Inspire" };
  const COLOR = { wuji: 0x7d8590, wuji2: 0x9aa1ab, ruka: 0x3d4148, inspire: 0xe4e2dc };
  const TIPS = { wuji: /^right_finger\d_link4$/, wuji2: /^r_.*_tip_sensor_frame$/, ruka: /^right_.._ds$/, inspire: /^right_R_.._L2$/ };
  const TOTAL = 9, ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), lin = c => new T.Color(c).convertSRGBToLinear();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 760px)");
  function arr(buf, L) { const n = L.shape.reduce((a, b) => a * b, 1); const C = { uint32: Uint32Array, float32: Float32Array }[L.dtype]; return new C(buf, L.offset, n); }
  async function load(name) {
    const base = "assets/vision/ot/ap_" + name;
    const [meta, mesh] = await Promise.all([fetch(base + ".json"), fetch(base + ".bin")]);
    if (!meta.ok || !mesh.ok) throw new Error("Could not load hand model " + name);
    return Promise.all([meta.json(), mesh.arrayBuffer()]);
  }

  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch { return; } // Keep the poster on devices without WebGL.
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.outputEncoding = T.sRGBEncoding;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1.6, 0.005, 20);
  const root = new T.Group(); root.rotation.x = -Math.PI / 2; scene.add(root);
  scene.add(new T.HemisphereLight(0xffffff, 0xc9bfb0, 0.7));
  const key = new T.DirectionalLight(0xffffff, 0.85); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.bias = -0.0003;
  key.shadow.camera.left = key.shadow.camera.bottom = -0.3; key.shadow.camera.right = key.shadow.camera.top = 0.3; scene.add(key, key.target);
  const rim = new T.DirectionalLight(0xfff1df, 0.4); rim.position.set(1.2, 0.6, -1.0); scene.add(rim);
  const toThree = v => new T.Vector3(v.x, v.z, -v.y);

  let S = null;            // the shared scene: object, print, human
  const H = {};            // per robot hand: meshes and poses
  let t = 6.6, playing = !reduced.matches, yaw = 0, pitch = 0, zoom = 1, last = performance.now(), visible = false, dirty = true;

  function buildShared([m0, b0]) {
    const L0 = m0.layout, oi = m0.body.indexOf("object"), om = m0.mesh[oi];
    const og = new T.BufferGeometry(); og.setAttribute("position", new T.BufferAttribute(arr(b0, L0[`mv_${om}`]), 3)); og.setIndex(new T.BufferAttribute(arr(b0, L0[`mf_${om}`]), 1)); og.computeVertexNormals();
    const P0 = arr(b0, L0.Pr), Q0 = arr(b0, L0.Qr);
    const Orec = new T.Matrix4().compose(new T.Vector3(P0[oi * 3], P0[oi * 3 + 1], P0[oi * 3 + 2]), new T.Quaternion(Q0[oi * 4 + 1], Q0[oi * 4 + 2], Q0[oi * 4 + 3], Q0[oi * 4]).normalize(), new T.Vector3(1, 1, 1));
    const HP = arr(b0, L0.human_print), n = og.attributes.position.count, col = new Float32Array(n * 3);
    og.setAttribute("color", new T.BufferAttribute(col, 3));
    const obj = new T.Mesh(og, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: T.DoubleSide })); obj.castShadow = true; obj.receiveShadow = true;
    Orec.decompose(obj.position, obj.quaternion, obj.scale); root.add(obj);
    const base = lin(0xe3b04b), red = lin(0xd2452a); let lastW = -1;
    const setPrint = w => { if (Math.abs(w - lastW) < 1e-3) return; lastW = w; for (let i = 0; i < n; i++) { const a = Math.min(1, HP[i] * 1.1) * w; col[i * 3] = base.r + (red.r - base.r) * a; col[i * 3 + 1] = base.g + (red.g - base.g) * a; col[i * 3 + 2] = base.b + (red.b - base.b) * a; } og.attributes.color.needsUpdate = true; };
    const hg = new T.BufferGeometry(); hg.setAttribute("position", new T.BufferAttribute(arr(b0, L0.human_v), 3)); hg.setIndex(new T.BufferAttribute(arr(b0, L0.human_f), 1)); hg.computeVertexNormals();
    const skin = new T.MeshStandardMaterial({ color: lin(0xe0b294), roughness: 0.62, transparent: true, opacity: 1, side: T.DoubleSide });
    const human = new T.Mesh(hg, skin); human.castShadow = true; root.add(human);
    const ground = new T.Mesh(new T.PlaneGeometry(3, 3), new T.ShadowMaterial({ opacity: 0.15 }));
    const bb = new T.Box3().setFromBufferAttribute(hg.attributes.position), bo = new T.Box3().setFromBufferAttribute(og.attributes.position).applyMatrix4(Orec);
    ground.position.z = Math.min(bb.min.z, bo.min.z) - 0.02; ground.receiveShadow = true; root.add(ground);
    const pc = new T.Vector3(); { let sw = 0; const a = og.attributes.position.array; for (let i = 0; i < n; i++) if (HP[i] > 0.3) { pc.x += a[i * 3] * HP[i]; pc.y += a[i * 3 + 1] * HP[i]; pc.z += a[i * 3 + 2] * HP[i]; sw += HP[i]; } pc.multiplyScalar(1 / sw).applyMatrix4(Orec); }
    const look = pc.clone().lerp(bb.getCenter(new T.Vector3()), 0.25);
    S = { og, obj, Orec, OrecInv: Orec.clone().invert(), setPrint, human, skin, look: toThree(look) };
  }
  function buildHand(name, [mh, bh]) {
    const L = mh.layout, oi = mh.body.indexOf("object");
    const Pr = arr(bh, L.Pr), Qr = arr(bh, L.Qr), Pe = arr(bh, L.Pe), Qe = arr(bh, L.Qe);
    const mat = (P, Qq, k) => new T.Matrix4().compose(new T.Vector3(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]), new T.Quaternion(Qq[k * 4 + 1], Qq[k * 4 + 2], Qq[k * 4 + 3], Qq[k * 4]).normalize(), new T.Vector3(1, 1, 1));
    const toRec = mat(Pr, Qr, oi).multiply(mat(Pe, Qe, oi).invert());    // the settled hand relative to the simulated case, put on the recorded one
    const ks = mh.body.map((b, k) => b === "object" ? -1 : k).filter(k => k >= 0);
    const geos = {}; mh.mesh.forEach(m => { if (geos[m]) return; const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(arr(bh, L[`mv_${m}`]), 3)); g.setIndex(new T.BufferAttribute(arr(bh, L[`mf_${m}`]), 1)); g.computeVertexNormals(); g.computeBoundingSphere(); geos[m] = g; });
    const robotMat = new T.MeshStandardMaterial({ color: lin(0x6f9bd1), roughness: 0.45, metalness: 0.1 });
    const ikMat = new T.MeshStandardMaterial({ color: lin(0x6f9bd1), roughness: 0.5, transparent: true, opacity: 0.18, depthWrite: false });
    const dec = M => { const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(); M.decompose(p, q, s); return { p, q }; };
    const robot = [], ghost = [], PA = [], PB = [];
    ks.forEach(k => { const g = geos[mh.mesh[k]];
      const r = new T.Mesh(g, robotMat); r.castShadow = true; r.visible = false; root.add(r); robot.push(r);
      const gh = new T.Mesh(g, ikMat); gh.visible = false; gh.renderOrder = 4; root.add(gh); ghost.push(gh);
      PA.push(dec(mat(Pr, Qr, k))); PB.push(dec(toRec.clone().multiply(mat(Pe, Qe, k)))); });
    const tips = [], seen = new Set();
    ks.forEach((k, q) => { if (TIPS[name].test(mh.body[k]) && !seen.has(mh.body[k])) { seen.add(mh.body[k]); tips.push(q); } });
    const ovL = S.og.attributes.position.array;
    const snap = pw => { const l = pw.clone().applyMatrix4(S.OrecInv); let bi = 0, bd = 1e9; for (let i = 0; i < ovL.length; i += 3) { const dx = ovL[i] - l.x, dy = ovL[i + 1] - l.y, dz = ovL[i + 2] - l.z, dd = dx * dx + dy * dy + dz * dz; if (dd < bd) { bd = dd; bi = i; } } return new T.Vector3(ovL[bi], ovL[bi + 1], ovL[bi + 2]).applyMatrix4(S.Orec); };
    const ctr = (q, p, qq) => geos[mh.mesh[ks[q]]].boundingSphere.center.clone().applyQuaternion(qq).add(p);
    const trails = tips.map(q => { const pts = []; for (let i = 0; i <= 24; i++) { const e = i / 24; pts.push(snap(ctr(q, PA[q].p.clone().lerp(PB[q].p, e), PA[q].q.clone().slerp(PB[q].q, e)))); } return pts; });
    H[name] = { robot, ghost, PA, PB, trails, robotMat, extra: [] };
  }
  const GREEN = new T.MeshBasicMaterial({ color: lin(0x2fa36b), depthTest: false, transparent: true }), DOT = new T.MeshBasicMaterial({ color: lin(0xd9851a), depthTest: false, transparent: true });
  let extra = [];
  const PANELS = ["human", "wuji", "wuji2", "ruka", "inspire", "new"];
  const cells = PANELS.map(h => { const c = document.createElement("div"); c.className = "v-ot-cell" + (h === "new" ? " v-ot-new" : "");
    c.innerHTML = h === "new" ? `<b>Unseen hand</b><span>Can the grasp transfer?</span><i>?</i>` : `<b>${NAMES[h]}</b><span></span>`; gridEl.appendChild(c); return c; });
  function handState(name, on) {
    const h = H[name]; if (!h) return;
    const e = ease((t - 2.6) / 4.0), vis = on && t >= 1.6;
    h.robot.forEach((m, q) => { m.visible = vis; if (vis) { m.position.copy(h.PA[q].p).lerp(h.PB[q].p, e); m.quaternion.copy(h.PA[q].q).slerp(h.PB[q].q, e); } });
    h.ghost.forEach((m, q) => { m.visible = on && t > 2.6; if (m.visible) { m.position.copy(h.PA[q].p); m.quaternion.copy(h.PA[q].q); } });
    h.extra.forEach(x => { x.visible = on; });
  }
  function draw() {
    if (!S) return;
    extra.forEach(x => { root.remove(x); x.geometry.dispose(); }); extra = [];
    const showH = humanBox.checked;
    S.setPrint(ease(Math.min(1, t / 1.4)));
    const fade = t < 1.6 ? 1 : Math.max(0, 1 - (t - 1.6) / 0.8);
    Object.entries(H).forEach(([name, h]) => {
      h.extra = []; const e = ease((t - 2.6) / 4.0);
      h.robotMat.color.copy(lin(0x6f9bd1)).lerp(lin(COLOR[name]), ease((t - 2.6) / 2.5));
      if (t > 2.6) h.trails.forEach(pts => { const k = Math.max(1, Math.round(e * 24)), p = pts.slice(0, k + 1);
        if (p.length > 1 && p[0].distanceTo(p[p.length - 1]) > 0.0015) { const x = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 24, 0.0009, 6, false), GREEN); x.renderOrder = 12; root.add(x); extra.push(x); h.extra.push(x); }
        const d = new T.Mesh(new T.SphereGeometry(t > 6.6 ? 0.0024 : 0.0017, 14, 10), t > 6.6 ? DOT : GREEN); d.position.copy(p[p.length - 1]); d.renderOrder = 13; root.add(d); extra.push(d); h.extra.push(d); });
    });
    const sub = name => name === "human" ? "Recorded grasp" : t < 1.6 ? "Human contacts" :
      t < 2.6 ? "Initial pose" : t < 6.6 ? "Aligning" : "Simulated grasp";
    PANELS.forEach((p, i) => {
      if (p === "new") return;
      const sp = cells[i].querySelector("span");
      if (sp.textContent !== sub(p)) sp.textContent = sub(p);
    });
    // one camera for every panel: the side that shows most of the print past the hand, turned by the reader's drag
    const W = stage.clientWidth, Hh = stage.clientHeight, cols = narrow.matches ? 2 : 3, rows = Math.ceil(PANELS.length / cols), pw = W / cols, ph = Hh / rows;
    gridEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    // Leave room for the hand name above and to the left of each grasp.
    camera.setViewOffset(pw, ph, -0.10 * pw, -0.085 * ph, pw, ph);
    const r = 0.338 * zoom, base = new T.Vector3(-0.855, 0.439, 0.275).normalize();
    const d = base.clone().applyAxisAngle(new T.Vector3(0, 0, 1), yaw - 0.25 + 0.5 * Math.min(1, t / TOTAL));
    const side = new T.Vector3(0, 0, 1).cross(d).normalize(); d.applyAxisAngle(side, pitch).normalize();
    camera.position.copy(S.look).add(toThree(d).multiplyScalar(r)); camera.lookAt(S.look);
    key.target.position.copy(S.look); key.position.copy(S.look).add(new T.Vector3(-0.3, 1.6, 0.45));
    renderer.setScissorTest(true); renderer.setClearColor(0x000000, 0); renderer.clear();
    PANELS.forEach((p, i) => {
      const cx = (i % cols) * pw, cy = Math.floor(i / cols) * ph, y = Hh - cy - ph;
      renderer.setViewport(cx, y, pw, ph); renderer.setScissor(cx, y, pw, ph);
      if (p === "new") return;
      Object.keys(H).forEach(n => handState(n, n === p));
      const hum = p === "human"; S.skin.opacity = hum ? 1 : fade; S.human.visible = showH && S.skin.opacity > 0.01;
      S.obj.visible = true;
      renderer.render(scene, camera);
    });
    renderer.setScissorTest(false);
  }
  const phases = [...root0.querySelectorAll(".v-ot-steps li")];
  let phaseOn = -1;
  function markPhase() {
    const k = phases.filter(li => t >= Number(li.dataset.t)).length - 1;
    if (k === phaseOn) return;
    phases.forEach((li, i) => {
      li.classList.toggle("on", i === k);
      const button = li.querySelector("button");
      if (i === k) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    slider.setAttribute("aria-valuetext", phases[k].textContent);
    phaseOn = k;
  }
  function setPlaying(on) {
    playing = on;
    playBtn.setAttribute("aria-label", on ? "Pause animation" : "Play animation");
    playBtn.textContent = on ? "❚❚" : "▶";
  }
  function seek(time) {
    t = time;
    slider.value = String(Math.round(Math.min(1, t / TOTAL) * Number(slider.max)));
    dirty = true;
  }
  function size() { renderer.setSize(stage.clientWidth, stage.clientHeight, false); dirty = true; }
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (playing && visible) seek(t + dt > TOTAL + 1.2 ? 0 : t + dt);
    if (dirty && visible) { markPhase(); draw(); dirty = false; }
    requestAnimationFrame(tick);
  }
  slider.addEventListener("input", () => {
    setPlaying(false);
    seek(Number(slider.value) / Number(slider.max) * TOTAL);
  });
  const poses = [1.5, 2.5, 4.6, 7.1];
  phases.forEach((li, i) => li.querySelector("button").addEventListener("click", () => {
    setPlaying(false);
    seek(poses[i]);
  }));
  playBtn.addEventListener("click", () => {
    if (!playing && t >= TOTAL) seek(0);
    setPlaying(!playing);
  });
  reduced.addEventListener("change", () => { if (reduced.matches) setPlaying(false); });
  humanBox.addEventListener("change", () => { dirty = true; });
  // drag to turn, wheel / pinch to zoom
  let drag = null;
  canvas.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; canvas.setPointerCapture(e.pointerId); stage.classList.add("dragging"); });
  canvas.addEventListener("pointermove", e => { if (!drag) return; yaw = drag.yaw - (e.clientX - drag.x) * 0.008; pitch = Math.max(-0.9, Math.min(0.9, drag.pitch + (e.clientY - drag.y) * 0.006)); dirty = true; });
  const up = () => { drag = null; stage.classList.remove("dragging"); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) return;   // a pinch (ctrl + wheel) zooms; a plain scroll keeps scrolling the page
    e.preventDefault(); zoom = Math.max(0.55, Math.min(2.2, zoom * Math.exp(e.deltaY * 0.0012))); dirty = true; }, { passive: false });
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; dirty = true; }, { threshold: 0.05 }).observe(stage);
  setPlaying(playing);
  seek(t);
  const hands = Object.keys(COLOR);
  Promise.all(hands.map(load)).then(models => {
    buildShared(models[0]);
    models.forEach((model, i) => buildHand(hands[i], model));
    size();
    markPhase();
    draw();
    root0.classList.add("ready");
    requestAnimationFrame(tick);
  }).catch(error => { console.error(error); renderer.dispose(); });
})();
