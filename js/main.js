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
  const statsFormat = value => Number(value || 0).toLocaleString('en-US');
  const getPublicJson = async (path, hosts) => {
    let lastError;
    for (const host of hosts) {
      try {
        const response = await fetch(host + path, {cache:'no-store'});
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return await response.json();
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error('Roblox public API unavailable');
  };
  const loadRobloxGame = async card => {
    if (card.dataset.statsLoading === 'true') return;
    card.dataset.statsLoading = 'true';
    const placeId = card.dataset.gameId;
    const updated = $('.game-updated', card);
    const feature = $('.game-feature-image', card);
    const thumbs = $('.game-thumbnails', card);
    try {
      const cacheKey = 'pm-roterminal-profile-' + placeId;
      let game;
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
        if (cached && Date.now() - cached.savedAt < 3600000) game = cached.data;
      } catch {}
      if (!game) {
        const profileResponse = await fetch('https://roterminal.co/api/v1/games/' + placeId, {cache:'no-store'});
        if (!profileResponse.ok) throw new Error('RoTerminal profile HTTP ' + profileResponse.status);
        const profile = await profileResponse.json();
        game = profile.data;
        if (!game || !game.id) throw new Error('RoTerminal did not return this game');
        try { localStorage.setItem(cacheKey, JSON.stringify({savedAt:Date.now(),data:game})); } catch {}
      }
      const liveResponse = await fetch('https://roterminal.co/api/v1/games/' + game.id + '/live', {cache:'no-store'});
      const livePayload = liveResponse.ok ? await liveResponse.json() : null;
      const live = livePayload?.data || {};
      const currentPlaying = Number(live.playing_now ?? game.playing_now ?? 0);
      const visits = Number(game.visits || 0);
      card.dataset.liveCcu = String(currentPlaying);
      card.dataset.visits = String(visits);
      $('.game-visits', card).textContent = statsFormat(visits);
      $('.game-favorites', card).textContent = statsFormat(game.favorites);
      $('.game-playing', card).textContent = statsFormat(currentPlaying);
      $('.game-peak', card).textContent = statsFormat(game.high_since_tracking_began?.players ?? game.high_last_14_days?.players ?? game.high_last_24h ?? 0);
      if (updated) updated.textContent = 'UPDATED ' + new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) + ' · ROTERMINAL DATA';
      sortGameCards();

      if (!feature || feature.dataset.galleryLoaded === 'true' || feature.dataset.galleryLoading === 'true') return;
      const universeId = game.id;
      feature.dataset.galleryLoading = 'true';
      if (thumbs) { thumbs.classList.add('is-loading'); thumbs.setAttribute('aria-busy','true'); }
      const imageHosts = ['https://thumbnails.roblox.com','https://thumbnails.roproxy.com'];
      const candidates = [
        '/v1/games/' + universeId + '/thumbnails?sortOrder=Asc&count=10&size=768x432&format=Png&isCircular=false',
        '/v1/places/' + placeId + '/thumbnails?sortOrder=Asc&count=10&size=768x432&format=Png&isCircular=false',
        '/v1/games/icons?universeIds=' + universeId + '&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false'
      ];
      let images = [];
      for (const path of candidates) {
        try {
          const result = await getPublicJson(path,imageHosts);
          for (const entry of (result.data || [])) {
            for (const item of (entry.thumbnails || [entry])) {
              const url = item.imageUrl || item.thumbnailUrl;
              if (url && (!item.state || item.state === 'Completed')) images.push({url,alt:item.altText || game.name + ' Roblox image'});
            }
          }
          images = images.filter((item,index,self) => self.findIndex(other => other.url === item.url) === index);
          if (images.length) break;
        } catch (error) { console.warn('Roblox thumbnail endpoint failed:',path,error); }
      }
      if (!images.length) throw new Error('No public images available');
      const showImage = (item,index) => {
        feature.classList.remove('loaded','image-unavailable');
        const preload = new Image();
        preload.onload = () => {
          feature.src = item.url;
          feature.alt = item.alt;
          feature.classList.add('loaded');
          feature.dataset.galleryLoaded = 'true';
          feature.dataset.galleryLoading = 'false';
          if (thumbs) {
            thumbs.querySelectorAll('.game-thumb').forEach(button => button.classList.remove('active'));
            thumbs.querySelector('.game-thumb[data-index="' + index + '"]')?.classList.add('active');
          }
        };
        preload.onerror = () => {
          feature.classList.add('image-unavailable');
          feature.dataset.galleryLoading = 'false';
        };
        preload.src = item.url;
      };
      if (thumbs) {
        thumbs.replaceChildren();
        images.slice(0,10).forEach((item,index) => {
          const button = document.createElement('button');
          button.className = 'game-thumb' + (index === 0 ? ' active' : '');
          button.type = 'button';
          button.dataset.index = String(index);
          button.setAttribute('aria-label','Show Roblox image ' + (index + 1));
          const image = document.createElement('img');
          image.src = item.url;
          image.alt = '';
          image.loading = 'lazy';
          image.onerror = () => button.classList.add('thumb-unavailable');
          button.append(image);
          button.addEventListener('click',() => showImage(item,index));
          thumbs.append(button);
        });
      }
      showImage(images[0],0);
      if (thumbs) { thumbs.classList.remove('is-loading'); thumbs.setAttribute('aria-busy','false'); }
    } catch(error) {
      console.error('RoTerminal data for place ' + placeId,error);
      if (updated && !updated.textContent.includes('ROTERMINAL DATA')) updated.textContent = 'ROTERMINAL DATA UNAVAILABLE · RETRYING';
      if (thumbs) {
        thumbs.classList.remove('is-loading');
        thumbs.setAttribute('aria-busy','false');
        thumbs.innerHTML = '<span class="thumbnail-note">NO PUBLIC GAME IMAGES AVAILABLE</span>';
      }
      if (feature) feature.dataset.galleryLoading = 'false';
    } finally {
      card.dataset.statsLoading = 'false';
    }
  };
  const sortGameCards = () => {
    const list = $('#all-games');
    if (!list) return;
    const cards = $$('.game-card[data-game-id]', list);
    cards.sort((a,b) => {
      const ccu = Number(b.dataset.liveCcu || -1) - Number(a.dataset.liveCcu || -1);
      if (ccu) return ccu;
      return Number(b.dataset.visits || 0) - Number(a.dataset.visits || 0);
    }).forEach(card => list.append(card));
  };
  const cards = $$('.game-card[data-game-id]');
  const refreshRobloxGames = () => cards.forEach(loadRobloxGame);
  refreshRobloxGames();
  setInterval(refreshRobloxGames,300000);
  const glow = $('.cursor-glow');
  if (glow && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches)
    addEventListener('pointermove', e => { glow.style.left=e.clientX+'px'; glow.style.top=e.clientY+'px'; }, {passive:true});
  const audio = $('#mafia-audio'), musicPlayer = $('#music-player'), musicToggle = $('#music-toggle'), musicStatus = $('#music-status'), musicVolume = $('#music-volume'), musicMute = $('#music-mute');
  let previousVolume = 0.28;
  if (audio) {
    audio.volume=0.28;
    const syncMusic=()=>{musicPlayer?.classList.toggle('is-playing',!audio.paused);musicToggle?.setAttribute('aria-label',audio.paused?'Play background music':'Pause background music');musicToggle?.setAttribute('aria-pressed',String(!audio.paused));if(musicStatus)musicStatus.textContent=audio.paused?'SOUNDTRACK PAUSED':audio.muted?'AUTOPLAY · MUTED BY BROWSER':'NOW PLAYING';};
    const startMusic=async()=>{try{await audio.play();syncMusic();}catch{audio.muted=true;try{await audio.play();syncMusic();if(musicStatus)musicStatus.textContent='AUTOPLAY · CLICK TO UNMUTE';}catch{if(musicStatus)musicStatus.textContent='CLICK TO START MUSIC';}}};
    startMusic();
    const unlock=()=>{if(!audio.paused&&audio.muted){audio.muted=false;audio.volume=Number(musicVolume?.value||0.28);syncMusic();}window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);};
    window.addEventListener('pointerdown',unlock,{once:true});window.addEventListener('keydown',unlock,{once:true});
    musicToggle?.addEventListener('click',async()=>{if(audio.paused){audio.muted=false;try{await audio.play();}catch{}}else audio.pause();syncMusic();});
    musicVolume?.addEventListener('input',()=>{audio.volume=Number(musicVolume.value);if(audio.volume>0){previousVolume=audio.volume;audio.muted=false;}if(musicMute)musicMute.textContent=audio.volume===0?'×':'♪';syncMusic();});
    musicMute?.addEventListener('click',()=>{if(audio.muted||audio.volume===0){audio.muted=false;audio.volume=previousVolume||0.28;if(musicVolume)musicVolume.value=String(audio.volume);if(musicMute)musicMute.textContent='♪';}else{previousVolume=audio.volume;audio.muted=true;if(musicMute)musicMute.textContent='×';}syncMusic();});
    audio.addEventListener('play',syncMusic);audio.addEventListener('pause',syncMusic);audio.addEventListener('volumechange',syncMusic);audio.addEventListener('error',()=>{if(musicStatus)musicStatus.textContent='AUDIO UNAVAILABLE';});
  }

  const progressBar = $('#scroll-progress span');
  const sections = $('main section[id], main section#about, main section#services, main section#games, main section#founders');
  const navLinks = $('.nav nav a[href^="#"]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const updateExperience = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    if (progressBar) progressBar.style.transform = 'scaleX(' + Math.min(1, scrollY / maxScroll) + ')';
    if (!reducedMotion) {
      $('.mafia-interlude-bg,.founders:before').forEach(el => {
        const parent = el.classList.contains('mafia-interlude-bg') ? el.parentElement : el.parentElement;
        const rect = parent.getBoundingClientRect();
        const progress = (innerHeight - rect.top) / (innerHeight + rect.height);
        el.style.setProperty('--scene-progress', Math.max(0, Math.min(1, progress)).toFixed(3));
      });
    }
    let active = '';
    sections.forEach(section => { if (section.getBoundingClientRect().top < innerHeight * .42) active = section.id; });
    navLinks.forEach(link => link.classList.toggle('is-active', Boolean(active) && link.getAttribute('href') === '#' + active));
  };
  let experienceTick = false;
  addEventListener('scroll', () => {
    if (!experienceTick) {
      requestAnimationFrame(() => { updateExperience(); experienceTick = false; });
      experienceTick = true;
    }
  }, {passive:true});
  updateExperience();
  if (!reducedMotion && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    $('.service-card,.game-card,.founder-card').forEach(card => {
      card.addEventListener('pointermove', event => {
        const rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - .5;
        const y = (event.clientY - rect.top) / rect.height - .5;
        card.style.setProperty('--tilt-y', (x * 5).toFixed(2) + 'deg');
        card.style.setProperty('--tilt-x', (-y * 4).toFixed(2) + 'deg');
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--tilt-x','0deg');
        card.style.setProperty('--tilt-y','0deg');
      });
    });
    const heroArt = $('.hero-art');
    heroArt?.addEventListener('pointermove', event => {
      const rect = heroArt.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - .5;
      const y = (event.clientY - rect.top) / rect.height - .5;
      heroArt.style.setProperty('--pointer-x', (x * 7).toFixed(2) + 'deg');
      heroArt.style.setProperty('--pointer-y', (-y * 6).toFixed(2) + 'deg');
      const banner = $('.hero-banner', heroArt);
      if (banner) banner.style.transform = 'translateZ(42px) rotateY(' + (-7 + x * 7).toFixed(2) + 'deg) rotateX(' + (3 - y * 6).toFixed(2) + 'deg)';
    });
    heroArt?.addEventListener('pointerleave', () => {
      const banner = $('.hero-banner', heroArt);
      if (banner) banner.style.transform = '';
    });
  }
  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
})();