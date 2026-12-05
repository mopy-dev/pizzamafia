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
  const tabs = $$('.tab'), cards = $$('.game-card'), empty = $('#empty-games');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    tabs.forEach(item => item.classList.toggle('active', item === tab));
    const current = tab.dataset.filter === 'current';
    cards.forEach(item => item.hidden = !current);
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
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error('Roblox public API unavailable');
  };
  const loadRobloxGame = async card => {
    const placeId = card.dataset.gameId;
    const updated = $('.game-updated', card);
    try {
      const universe = await getPublicJson('/universes/v1/places/' + placeId + '/universe', ['https://apis.roblox.com','https://apis.roproxy.com']);
      const universeId = universe.universeId;
      if (!universeId) throw new Error('No universe ID returned');
      const info = await getPublicJson('/v1/games?universeIds=' + universeId, ['https://games.roblox.com','https://games.roproxy.com']);
      const game = info.data && info.data[0];
      if (!game) throw new Error('No public game details returned');
      $('.game-visits', card).textContent = statsFormat(game.visits);
      $('.game-favorites', card).textContent = statsFormat(game.favoritedCount);
      if (updated) updated.textContent = 'UPDATED ' + new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) + ' · LIVE ROBLOX DATA';
      const feature = $('.game-feature-image', card), thumbs = $('.game-thumbnails', card);
      if (!feature || feature.dataset.loaded === 'true') return;
      let media;
      try {
        media = await getPublicJson('/v1/games/multiget/thumbnails?universeIds=' + universeId + '&countPerUniverse=10&size=768x432&format=Png&isCircular=false', ['https://thumbnails.roblox.com','https://thumbnails.roproxy.com']);
      } catch {
        media = await getPublicJson('/v1/games/' + universeId + '/thumbnails?count=10&size=768x432&format=Png&isCircular=false', ['https://thumbnails.roblox.com','https://thumbnails.roproxy.com']);
      }
      let images = [];
      for (const entry of (media.data || [])) for (const item of (entry.thumbnails || [entry])) if (item.imageUrl) images.push({url:item.imageUrl,alt:item.altText || game.name + ' thumbnail'});
      images = images.filter((item,index,self) => self.findIndex(other => other.url === item.url) === index);
      if (!images.length) throw new Error('No public thumbnails returned');
      feature.src=images[0].url; feature.alt=images[0].alt; feature.dataset.loaded='true'; feature.classList.add('loaded');
      if (thumbs) {
        thumbs.replaceChildren();
        images.slice(0,10).forEach((item,index) => {
          const button=document.createElement('button'); button.className='game-thumb'+(index===0?' active':''); button.type='button'; button.setAttribute('aria-label','Show thumbnail '+(index+1));
          const image=document.createElement('img'); image.src=item.url; image.alt=''; image.loading='lazy'; button.append(image);
          button.addEventListener('click',()=>{feature.src=item.url;feature.alt=item.alt;thumbs.querySelectorAll('.game-thumb').forEach(el=>el.classList.remove('active'));button.classList.add('active');});
          thumbs.append(button);
        });
      }
    } catch(error) {
      console.error('Roblox data for place '+placeId,error);
      if(updated) updated.textContent='ROBLOX DATA UNAVAILABLE · RETRYING';
    }
  };
  const refreshRobloxGames=()=>cards.forEach(loadRobloxGame);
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
  $('#year').textContent = new Date().getFullYear();
})();