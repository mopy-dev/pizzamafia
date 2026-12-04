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

  const statsFormat = value => Number(value || 0).toLocaleString('en-US');
  const getPublicJson = async (path, hosts) => {
    let lastError;
    for (const host of hosts) {
      try {
        const response = await fetch(host + path, {cache:'no-store'});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return await response.json();
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error('Public API unavailable');
  };

  const loadGameStats = async () => {
    const feature = $('#game-feature-image');
    const thumbs = $('#game-thumbnails');
    const updated = $('#game-updated');
    const peakElement = $('#game-peak');
    const visitsElement = $('#game-visits');
    const playingElement = $('#game-playing');
    if (updated && !updated.dataset.loaded) updated.textContent = 'FETCHING LIVE ROBLOX DATA…';
    try {
      const placeId = '117090975481234';
      const universeInfo = await getPublicJson('/universes/v1/places/' + placeId + '/universe', ['https://apis.roblox.com','https://apis.roproxy.com']);
      const universeId = universeInfo.universeId;
      if (!universeId) throw new Error('Roblox did not return a universe ID');

      const gameInfo = await getPublicJson('/v1/games?universeIds=' + universeId, ['https://games.roblox.com','https://games.roproxy.com']);
      const game = gameInfo.data && gameInfo.data[0];
      if (!game) throw new Error('Roblox game data was empty');

      const playing = Number(game.playing || 0);
      const visits = Number(game.visits || 0);
      if (playingElement) playingElement.textContent = statsFormat(playing);
      if (visitsElement) visitsElement.textContent = statsFormat(visits);

      const peakKey = 'pizza-mafia-peak-' + universeId;
      let peakRecord = null;
      try { peakRecord = JSON.parse(localStorage.getItem(peakKey) || 'null'); } catch {}
      const previousPeak = peakRecord && Number(peakRecord.value) || 0;
      const peak = Math.max(previousPeak, playing);
      if (!peakRecord || peak > previousPeak) {
        peakRecord = {value:peak,since:new Date().toISOString()};
        try { localStorage.setItem(peakKey, JSON.stringify(peakRecord)); } catch {}
      }
      if (peakElement) peakElement.textContent = statsFormat(peak);
      if (updated) {
        updated.textContent = 'LIVE ROBLOX DATA · PEAK TRACKED ON THIS DEVICE SINCE ' + new Date(peakRecord.since).toLocaleDateString('en-US');
        updated.dataset.loaded = 'true';
      }

      if (!feature || feature.dataset.fetched === 'true') return;
      const thumbnailData = await getPublicJson('/v1/games/' + universeId + '/thumbnails?count=10&size=768x432&format=Png&isCircular=false', ['https://thumbnails.roblox.com','https://thumbnails.roproxy.com']);
      const images = (thumbnailData.data || []).filter(item => item.imageUrl).map(item => ({url:item.imageUrl,alt:item.altText || game.name || 'Roblox game thumbnail'}));
      if (!images.length) throw new Error('Roblox returned no game thumbnails');

      feature.src = images[0].url;
      feature.alt = images[0].alt;
      feature.dataset.fetched = 'true';
      feature.classList.add('loaded');
      if (thumbs) {
        thumbs.replaceChildren();
        images.slice(0,10).forEach((item,index) => {
          const button = document.createElement('button');
          button.className = 'game-thumb' + (index === 0 ? ' active' : '');
          button.type = 'button';
          button.setAttribute('aria-label','Show game thumbnail ' + (index + 1));
          const image = document.createElement('img');
          image.src = item.url;
          image.alt = '';
          image.loading = 'lazy';
          button.append(image);
          button.addEventListener('click', () => {
            feature.src = item.url;
            feature.alt = item.alt;
            thumbs.querySelectorAll('.game-thumb').forEach(thumb => thumb.classList.remove('active'));
            button.classList.add('active');
          });
          thumbs.append(button);
        });
      }
    } catch (error) {
      console.error('Pizza Mafia Roblox data:', error);
      if (updated) updated.textContent = 'ROBLOX DATA TEMPORARILY UNAVAILABLE — RETRYING';
    }
  };
  loadGameStats();
  setInterval(loadGameStats, 60000);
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