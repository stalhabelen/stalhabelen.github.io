(() => {
  const root = document.documentElement;
  const button = document.getElementById('themeBtn');
  function setTheme(theme) {
    root.dataset.theme = theme;
    if (!button) return;
    const label = button.querySelector('[data-theme-label]');
    if (label) label.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    button.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    button.title = theme === 'dark' ? 'Light theme' : 'Dark theme';
  }
  let theme = 'light';
  try { theme = localStorage.getItem('theme') === 'dark' ? 'dark' : 'light'; } catch (_) {}
  setTheme(theme);
  button?.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try { localStorage.setItem('theme', next); } catch (_) {}
  });

  // Native disclosure keeps navigation usable even without JavaScript.
  const more = document.querySelector('.nav-more');
  if (more) {
    const summary = more.querySelector('summary');
    document.addEventListener('click', event => {
      if (!more.contains(event.target)) more.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && more.open) {
        more.open = false;
        summary.focus();
        event.preventDefault();
      }
    });
    more.addEventListener('focusout', event => {
      if (event.relatedTarget && !more.contains(event.relatedTarget)) more.open = false;
    });
    more.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
      more.open = false;
    }));
    window.addEventListener('pageshow', () => { more.open = false; });
  }

  const motto = document.getElementById('mottoText');
  const languages = document.querySelectorAll('.lang-btn');
  languages.forEach(button => button.addEventListener('click', () => {
    const lang = button.dataset.lang;
    if (!motto || !motto.dataset[lang]) return;
    motto.textContent = motto.dataset[lang];
    motto.lang = lang;
    languages.forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
  }));

  // Match the full film to the same viewport breakpoint used on the project site.
  const filmLink = document.querySelector('a[data-portrait]');
  if (filmLink) {
    const landscape = filmLink.href;
    const portrait = window.matchMedia('(max-aspect-ratio: 4/5)');
    const selectFilm = () => { filmLink.href = portrait.matches ? filmLink.dataset.portrait : landscape; };
    selectFilm();
    portrait.addEventListener('change', selectFilm);
  }

  const videos = document.querySelectorAll('video[data-src]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function loadVideo(video, userInitiated = false) {
    if (video.dataset.src) {
      video.src = video.dataset.src;
      delete video.dataset.src;
      video.load();
    }
    if (userInitiated || (!reducedMotion.matches && !document.hidden && !video.dataset.paused)) {
      video.play().catch(() => {});
    }
  }
  videos.forEach(video => {
    const toggle = video.parentElement.querySelector('.film-toggle');
    video.controls = !toggle;
    video.muted = true;
    if (!toggle) return;
    const playLabel = toggle.getAttribute('aria-label');
    const pauseLabel = playLabel.replace(/^Play /, 'Pause ');
    const syncToggle = () => {
      toggle.classList.toggle('is-playing', !video.paused);
      toggle.setAttribute('aria-label', video.paused ? playLabel : pauseLabel);
    };
    video.addEventListener('play', syncToggle);
    video.addEventListener('pause', syncToggle);
    toggle.addEventListener('click', () => {
      if (video.paused) {
        delete video.dataset.paused;
        loadVideo(video, true);
      } else {
        video.dataset.paused = 'true';
        video.pause();
      }
    });
    toggle.hidden = false;
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) loadVideo(target);
        else target.pause();
      });
    }, { threshold: 0.12 });
    videos.forEach(video => observer.observe(video));
  } else {
    videos.forEach(video => loadVideo(video));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) videos.forEach(video => video.pause());
    else videos.forEach(video => {
      const rect = video.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) loadVideo(video);
    });
  });

  const categoryLinks = document.querySelectorAll('.category-nav a');
  if (categoryLinks.length && 'IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        categoryLinks.forEach(link => {
          if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-10% 0px -65% 0px' });
    document.querySelectorAll('.rec-sections section').forEach(section => sectionObserver.observe(section));
  }
})();
