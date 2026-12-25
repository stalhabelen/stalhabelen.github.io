/* Keep demonstrations quiet off screen and respect manual pauses. */
(function () {
  if (!("IntersectionObserver" in window)) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const visible = new Set(), paused = new WeakSet();
  function sync(video) {
    if (document.hidden || !visible.has(video) || reduced.matches) video.pause();
    else if (!paused.has(video)) video.play().catch(() => {});
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio >= 0.15) visible.add(entry.target);
      else visible.delete(entry.target);
      sync(entry.target);
    }
  }, {threshold: 0.15});
  document.querySelectorAll("main video").forEach(video => {
    video.muted = true;
    video.addEventListener("pause", () => {
      if (visible.has(video) && !document.hidden && !reduced.matches) paused.add(video);
    });
    video.addEventListener("play", () => paused.delete(video));
    observer.observe(video);
  });
  document.addEventListener("visibilitychange", () => visible.forEach(sync));
  reduced.addEventListener("change", () => visible.forEach(sync));
})();
