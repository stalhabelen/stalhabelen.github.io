/* Research direction page: the robot-hand strip's object picker, and videos that play only while on screen. */
(function () {
  const hv = document.getElementById("handsVid");
  if (hv) document.querySelectorAll(".v-pick button").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".v-pick button").forEach(o => o.setAttribute("aria-pressed", String(o === b)));
    hv.poster = `assets/vision/hands_${b.dataset.v}.jpg`;
    hv.src = `assets/vision/hands_${b.dataset.v}.mp4`;
    hv.play().catch(() => {});
  }));
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && !reduce) v.play().catch(() => {}); else v.pause();
  }), { threshold: 0.2 });
  document.querySelectorAll("main video").forEach(v => { if (reduce) v.removeAttribute("autoplay"); io.observe(v); });
})();
