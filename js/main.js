(() => {
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const loader = $('#loader');
  window.addEventListener('load', () => setTimeout(() => {
    loader?.classList.add('done');
    setTimeout(() => loader?.remove(), 1000);
  }, 450));
  const hero = $('#hero-scroll');
  let ticking = false;
  const updateHero = () => {
    if (!hero) return;
    const rect = hero.getBoundingClientRect();
    const range = Math.max(1, hero.offsetHeight - innerHeight);
    const progress = Math.min(1, Math.max(0, -rect.top / range));
    hero.style.setProperty('--hero-progress', progress.toFixed(4));
  };
  addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(() => { updateHero(); ticking=false; }); ticking=true; }
  }, {passive:true});
  updateHero();
  const nav = $('#nav');
  const updateNav = () => nav?.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', updateNav, {passive:true}); updateNav();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
    }), {threshold:.13, rootMargin:'0px 0px -35px 0px'});
    $$('.reveal').forEach(el => observer.observe(el));
  } else $$('.reveal').forEach(el => el.classList.add('visible'));
  $('.menu-toggle')?.addEventListener('click', () => nav?.classList.toggle('menu-open'));
  $$('.nav nav a').forEach(link => link.addEventListener('click', () => nav?.classList.remove('menu-open')));
  const tabs = $$('.tab'), card = $('.game-card'), empty = $('#empty-games');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    tabs.forEach(item => item.classList.toggle('active', item === tab));
    const current = tab.dataset.filter === 'current';
    if (card) card.hidden = !current;
    if (empty) empty.hidden = current;
  }));
  const glow = $('.cursor-glow');
  if (glow && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches)
    addEventListener('pointermove', e => { glow.style.left=e.clientX+'px'; glow.style.top=e.clientY+'px'; }, {passive:true});
  const audio = $('#mafia-audio');
  const musicPlayer = $('#music-player');
  const musicToggle = $('#music-toggle');
  const musicStatus = $('#music-status');
  const musicVolume = $('#music-volume');
  const musicMute = $('#music-mute');
  let previousVolume = 0.28;
  if (audio) audio.volume = 0.28;
  musicToggle?.addEventListener('click', async () => {
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        musicPlayer?.classList.add('is-playing');
        musicToggle.setAttribute('aria-label', 'Pause background music');
        musicToggle.setAttribute('aria-pressed', 'true');
        if (musicStatus) musicStatus.textContent = 'NOW PLAYING';
      } catch {
        if (musicStatus) musicStatus.textContent = 'COULD NOT PLAY AUDIO';
      }
    } else {
      audio.pause();
      musicPlayer?.classList.remove('is-playing');
      musicToggle.setAttribute('aria-label', 'Play background music');
      musicToggle.setAttribute('aria-pressed', 'false');
      if (musicStatus) musicStatus.textContent = 'SOUNDTRACK PAUSED';
    }
  });
  musicVolume?.addEventListener('input', () => {
    if (!audio) return;
    audio.volume = Number(musicVolume.value);
    if (audio.volume > 0) previousVolume = audio.volume;
    if (musicMute) musicMute.textContent = audio.volume === 0 ? '×' : '♪';
  });
  musicMute?.addEventListener('click', () => {
    if (!audio || !musicVolume) return;
    if (audio.volume > 0) {
      previousVolume = audio.volume;
      audio.volume = 0;
      musicVolume.value = '0';
      musicMute.textContent = '×';
    } else {
      audio.volume = previousVolume || 0.28;
      musicVolume.value = String(audio.volume);
      musicMute.textContent = '♪';
    }
  });
  audio?.addEventListener('error', () => { if (musicStatus) musicStatus.textContent = 'AUDIO UNAVAILABLE'; });
  $('#year').textContent = new Date().getFullYear();
})();