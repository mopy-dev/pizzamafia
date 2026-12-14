(() => {
  const games = [
    {id:'117090975481234',slug:'guess-the-anime',name:'Guess The Anime'},
    {id:'82605394674193',slug:'be-the-manager',name:'Be The Manager'},
    {id:'100632832332148',slug:'fix-pcs',name:'Fix PCs'}
  ];
  const base='https://roterminal.co/api/v1';
  const fmt=n=>n==null?'—':Number(n).toLocaleString('en-US');
  const pct=n=>n==null?'—':(Number(n)>0?'+':'')+Number(n).toFixed(1)+'%';
  const date=v=>v?new Date(v).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'—';
  const safe=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const get=async path=>{const r=await fetch(base+path,{cache:'no-store'});if(!r.ok)throw new Error('RoTerminal API returned '+r.status);const j=await r.json();if(j.error)throw new Error(j.error.message||'RoTerminal request failed');return j;};
  const cached=async(key,loader,ttl=1800000)=>{try{const v=JSON.parse(localStorage.getItem('pm-rt-'+key)||'null');if(v&&Date.now()-v.time<ttl)return v.value;}catch{}const value=await loader();try{localStorage.setItem('pm-rt-'+key,JSON.stringify({time:Date.now(),value}));}catch{}return value;};
  const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value??'—';};
  const metric=(label,value,sub='')=>'<div class="metric panel"><span>'+safe(label)+'</span><strong>'+safe(value)+'</strong><small>'+safe(sub)+'</small></div>';
  const row=(label,value)=>'<div class="data-row"><span>'+safe(label)+'</span><strong>'+safe(value)+'</strong></div>';
  const renderChart=(target,dataset,rangeDays=30)=>{
    const el=document.getElementById(target);if(!el)return;
    const columns=dataset?.columns||[],rows=dataset?.rows||[];
    const index=columns.findIndex((v,i)=>i>0);
    if(index<0||!rows.length){el.innerHTML='<div class="empty-state">No player history has been recorded for this game yet.</div>';return;}
    const points=rows.map(r=>({t:Number(r[0]),v:Number(r[index])})).filter(p=>Number.isFinite(p.v));
    if(points.length<2){el.innerHTML='<div class="empty-state">Not enough historical data yet.</div>';return;}
    const min=Math.min(...points.map(p=>p.v)),max=Math.max(...points.map(p=>p.v)),span=Math.max(1,max-min);
    const xy=points.map((p,i)=>(i/(points.length-1)*1000)+','+(270-(p.v-min)/span*235)).join(' ');
    el.innerHTML='<svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="Player count over time"><defs><linearGradient id="chartGradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#ffbf4d" stop-opacity=".28"/><stop offset="100%" stop-color="#ffbf4d" stop-opacity="0"/></linearGradient></defs><line class="chart-gridline" x1="0" y1="35" x2="1000" y2="35"/><line class="chart-gridline" x1="0" y1="150" x2="1000" y2="150"/><line class="chart-gridline" x1="0" y1="270" x2="1000" y2="270"/><polygon class="chart-fill" points="0,300 '+xy+' 1000,300"/><polyline class="chart-line" points="'+xy+'"/></svg><div class="chart-labels"><span>'+safe(new Date(points[0].t*1000).toLocaleDateString())+'</span><span>High '+fmt(max)+' players</span><span>'+safe(new Date(points.at(-1).t*1000).toLocaleDateString())+'</span></div>';
  };
  const loadOverview=async()=>{
    const list=document.getElementById('overview-games');if(!list)return;
    list.innerHTML=games.map(g=>'<a class="overview-card panel" href="/analytics/'+g.slug+'/" data-id="'+g.id+'"><div class="overview-card-top"><h2>'+g.name+'</h2><span class="game-rank">LOADING</span></div><div class="overview-stats"><div><span>LIVE PLAYERS</span><strong class="loading-shimmer">—</strong></div><div><span>TOTAL VISITS</span><strong class="loading-shimmer">—</strong></div></div><span class="view-analytics">OPEN ANALYTICS ↗</span></a>').join('');
    const results=await Promise.all(games.map(async g=>{
      try{
        const profile=await cached('overview-'+g.id,async()=> (await get('/games/'+g.id)).data,3600000);
        let live=profile.playing_now;
        try{live=(await get('/games/'+profile.id+'/live')).data.playing_now??live;}catch{}
        return {g,profile,live};
      }catch(error){return {g,error};}
    }));
    results.sort((a,b)=>(Number(b.live??-1)-Number(a.live??-1))||(Number(b.profile?.visits||0)-Number(a.profile?.visits||0)));
    list.innerHTML=results.map((r,i)=>'<a class="overview-card panel" href="/analytics/'+r.g.slug+'/" data-id="'+r.g.id+'"><div class="overview-card-top"><h2>'+safe(r.profile?.name||r.g.name)+'</h2><span class="game-rank">#'+(i+1)+' · '+(r.error?'UNAVAILABLE':'RANKED BY CCU')+'</span></div><div class="overview-stats"><div><span>LIVE PLAYERS</span><strong>'+fmt(r.live)+'</strong></div><div><span>TOTAL VISITS</span><strong>'+fmt(r.profile?.visits)+'</strong></div></div><span class="view-analytics">OPEN ANALYTICS ↗</span></a>').join('');
  };
  const loadGame=async()=>{
    const id=document.body.dataset.gameId;if(!id)return;
    const game=games.find(g=>g.id===id);if(!game)return;
    set('game-name',game.name);set('game-subtitle','Live game intelligence, player history and public Roblox performance.');
    const status=document.getElementById('data-status');if(status)status.textContent='LOADING ROTERMINAL DATA…';
    try{
      const profile=await cached('profile-'+id,async()=> (await get('/games/'+id)).data,1800000);
      const universe=profile.id;
      const [series,days,updates,charts]=await Promise.all([
        cached('series-'+universe,async()=> (await get('/series?games='+universe+'&days=30')).data,1800000),
        cached('days-'+universe,async()=> (await get('/games/'+universe+'/days?days=30')).data,1800000),
        cached('updates-'+universe,async()=> (await get('/games/'+universe+'/updates?limit=10')).data,1800000),
        cached('charts-'+universe,async()=> (await get('/games/'+universe+'/charts')).data,1800000)
      ]);
      let live=profile.playing_now;
      try{live=(await get('/games/'+universe+'/live')).data.playing_now??live;}catch{}
      set('game-name',profile.name||game.name);
      set('game-subtitle',(profile.genre||'Roblox experience')+' · '+(profile.developer||'Pizza Mafia Games'));
      set('data-status','LIVE DATA · '+date(profile.as_of||new Date().toISOString()));
      const sourceLink=document.getElementById('roterminal-link');if(sourceLink)sourceLink.href=profile.link||'https://roterminal.co/g/'+universe;
      const high=profile.high_since_tracking_began?.players??profile.high_last_14_days?.players??profile.high_last_24h;
      const momentum=profile.momentum?.stage||'Not enough history';
      const metrics=[
        ['LIVE PLAYERS',fmt(live),'Current concurrent users'],
        ['24H PEAK',fmt(profile.high_last_24h),'Highest concurrent players in 24 hours'],
        ['14-DAY PEAK',fmt(profile.high_last_14_days?.players),profile.high_last_14_days?.at?date(profile.high_last_14_days.at):'Highest in 14 days'],
        ['ALL-TIME TRACKED PEAK',fmt(high),profile.high_since_tracking_began?.at?date(profile.high_since_tracking_began.at):'Highest since tracking began'],
        ['AVERAGE PLAYERS · 7D',fmt(profile.momentum?.average_last_7_days),'Time-weighted average'],
        ['TOTAL VISITS',fmt(profile.visits),'All-time Roblox visits'],
        ['VISITS · 24H',fmt(profile.visits_a_day),'Visits in the last 24 hours'],
        ['FAVORITES',fmt(profile.favorites),'Roblox users who favorited the game'],
        ['LIKE RATIO',profile.likes==null?'—':profile.likes.toFixed(1)+'%',fmt(profile.votes)+' total votes'],
        ['AVG. VISIT LENGTH',profile.average_visit_minutes==null?'—':profile.average_visit_minutes+' min','Average time per visit'],
        ['CHANGE · 1H',pct(profile.change_1h),'Compared with one hour ago'],
        ['CHANGE · 24H',pct(profile.change_24h),'Compared with the same time yesterday'],
        ['ROBLOX PLAYER RANK',profile.place_on_roblox_by_players?.rank?'#'+fmt(profile.place_on_roblox_by_players.rank):'—','Among tracked Roblox games'],
        ['SHARE OF ROBLOX',profile.share_of_everyone_on_roblox==null?'—':profile.share_of_everyone_on_roblox+'%','Share of all Roblox players online'],
        ['NEW PLAYERS · 24H',fmt(profile.new_players_a_day),'Estimated first-time players'],
        ['ACCOUNTS EVER PLAYED',fmt(profile.played_by_accounts),'Estimated unique accounts'],
        ['PLAYERS · 14D PEAK DATE',date(profile.high_last_14_days?.at),'When the 14-day high occurred']
      ];
      document.getElementById('metrics-grid').innerHTML=metrics.map(m=>metric(...m)).join('');
      document.getElementById('game-facts').innerHTML=[
        row('Genre',profile.genre),row('Developer',profile.developer),row('Momentum',momentum),
        row('7-day trend',pct(profile.momentum?.against_the_7_days_before)),row('Genre rank',profile.genre_place?.rank?'#'+fmt(profile.genre_place.rank)+' / '+fmt(profile.genre_place.of):'—'),
        row('Release date',profile.came_out),row('Age',profile.days_old!=null?fmt(profile.days_old)+' days':'—'),
        row('Last updated',date(profile.last_updated)),row('Server capacity',fmt(profile.server_size)),
        row('Busiest hour',profile.busiest_hour_new_york||'—'),row('Developer studio',profile.studio?.name||'—'),
        row('Studio members',fmt(profile.studio?.members)),row('Studio games',fmt(profile.studio?.games)),
        row('Studio live players',fmt(profile.studio?.players_in_all_their_games_now)),
        row('Studio developer rank',profile.studio?.place_among_developers?.rank?'#'+fmt(profile.studio.place_among_developers.rank):'—'),
        row('New players per day (estimate)',fmt(profile.new_players_a_day)),
        row('Accounts ever played (estimate)',fmt(profile.played_by_accounts)),
        row('Game passes',fmt(profile.store?.passes)),
        row('Cheapest game pass',profile.store?.cheapest_robux!=null?fmt(profile.store.cheapest_robux)+' R$':'—'),
        row('Typical game pass',profile.store?.typical_robux!=null?fmt(profile.store.typical_robux)+' R$':'—'),
        row('Most expensive game pass',profile.store?.priciest_robux!=null?fmt(profile.store.priciest_robux)+' R$':'—'),
        row('Roblox total players online',fmt(profile.all_of_roblox?.playing_now)),
        row('Roblox 24h change',pct(profile.all_of_roblox?.change_24h))
      ].join('');
      const dataset=series.datasets?.[0];renderChart('player-chart',dataset);
      const daily=days.days||[];
      document.getElementById('daily-rows').innerHTML=daily.slice(0,30).map(d=>'<tr><td>'+safe(d.day)+'</td><td>'+fmt(d.average)+'</td><td>'+fmt(d.peak)+'</td><td>'+fmt(d.low)+'</td><td>'+fmt(d.visits_that_day)+'</td><td>'+(d.partial?'<span class="tag">PARTIAL</span>':safe(d.what_happened||'—'))+'</td></tr>').join('')||'<tr><td colspan="6">No daily history available.</td></tr>';
      const updateRows=updates.updates||profile.updates||[];
      document.getElementById('update-rows').innerHTML=updateRows.map(u=>'<tr><td>'+safe(date(u.at))+'</td><td>'+safe(u.title||'Game update')+'</td><td>'+fmt(u.versions_published??1)+'</td><td>'+(u.measuring?'<span class="tag">MEASURING</span>':pct(u.change??u.players_after_update))+'</td><td>'+fmt(u.measured_over_hours)+'h</td></tr>').join('')||'<tr><td colspan="5">No update history available on the public plan.</td></tr>';
      const places=charts.places||[];
      document.getElementById('chart-rows').innerHTML=places.slice(0,30).map(p=>'<tr><td>'+safe(p.chart)+'</td><td>'+safe(p.country_name||'Worldwide')+'</td><td>'+(p.place?'#'+fmt(p.place):'—')+'</td><td>'+(p.move==null?'—':(p.move>0?'<span class="positive">▲ '+fmt(p.move)+'</span>':p.move<0?'<span class="negative">▼ '+fmt(Math.abs(p.move))+'</span>':'—'))+'</td></tr>').join('')||'<tr><td colspan="4">This game is not currently listed on a tracked Roblox chart.</td></tr>';
      const rivals=profile.rivals_in_genre||[];
      document.getElementById('rival-rows').innerHTML=rivals.map(r=>'<tr><td><a href="'+safe(r.link||'#')+'" target="_blank" rel="noreferrer">'+safe(r.name)+'</a></td><td>'+fmt(r.playing_now)+'</td><td>'+pct(r.change_24h)+'</td></tr>').join('')||'<tr><td colspan="3">No comparable games returned.</td></tr>';
      const events=profile.events||[];
      document.getElementById('event-rows').innerHTML=events.map(e=>'<tr><td>'+safe(date(e.at))+'</td><td>'+safe(e.what)+'</td><td><span class="tag">'+safe(e.kind||'EVENT')+'</span></td></tr>').join('')||'<tr><td colspan="3">No notable events recorded yet.</td></tr>';
      const ownCharts=profile.roblox_charts_now||[];
      if(ownCharts.length){document.getElementById('chart-rows').innerHTML+=ownCharts.map(p=>'<tr><td>'+safe(p.chart)+'</td><td>Worldwide</td><td>#'+fmt(p.place)+'</td><td>Best #'+fmt(p.best_place)+'</td></tr>').join('');}
      const latest=profile.as_of||new Date().toISOString();set('last-updated',date(latest));
      if(status)status.textContent='CONNECTED · ROTERMINAL';
    }catch(error){
      console.error(error);if(status)status.textContent='COULD NOT LOAD ALL DATA';
      const el=document.getElementById('metrics-grid');if(el)el.innerHTML='<div class="panel empty-state">RoTerminal data could not be loaded. Please try again in a moment. '+safe(error.message)+'</div>';
    }
  };
  document.getElementById('refresh-data')?.addEventListener('click',()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('pm-rt-')).forEach(k=>localStorage.removeItem(k));}catch{}location.reload();});
  if(document.body.dataset.page==='overview')loadOverview();
  if(document.body.dataset.page==='game')loadGame();
})();:'—'),
        row('Typical game pass',profile.store?.typical_robux!=null?fmt(profile.store.typical_robux)+' R
      const dataset=series.datasets?.[0];renderChart('player-chart',dataset);
      const daily=days.days||[];
      document.getElementById('daily-rows').innerHTML=daily.slice(0,30).map(d=>'<tr><td>'+safe(d.day)+'</td><td>'+fmt(d.average)+'</td><td>'+fmt(d.peak)+'</td><td>'+fmt(d.low)+'</td><td>'+fmt(d.visits_that_day)+'</td><td>'+(d.partial?'<span class="tag">PARTIAL</span>':safe(d.what_happened||'—'))+'</td></tr>').join('')||'<tr><td colspan="6">No daily history available.</td></tr>';
      const updateRows=updates.updates||profile.updates||[];
      document.getElementById('update-rows').innerHTML=updateRows.map(u=>'<tr><td>'+safe(date(u.at))+'</td><td>'+safe(u.title||'Game update')+'</td><td>'+fmt(u.versions_published??1)+'</td><td>'+(u.measuring?'<span class="tag">MEASURING</span>':pct(u.change??u.players_after_update))+'</td><td>'+fmt(u.measured_over_hours)+'h</td></tr>').join('')||'<tr><td colspan="5">No update history available on the public plan.</td></tr>';
      const places=charts.places||[];
      document.getElementById('chart-rows').innerHTML=places.slice(0,30).map(p=>'<tr><td>'+safe(p.chart)+'</td><td>'+safe(p.country_name||'Worldwide')+'</td><td>'+(p.place?'#'+fmt(p.place):'—')+'</td><td>'+(p.move==null?'—':(p.move>0?'<span class="positive">▲ '+fmt(p.move)+'</span>':p.move<0?'<span class="negative">▼ '+fmt(Math.abs(p.move))+'</span>':'—'))+'</td></tr>').join('')||'<tr><td colspan="4">This game is not currently listed on a tracked Roblox chart.</td></tr>';
      const latest=profile.as_of||new Date().toISOString();set('last-updated',date(latest));
      if(status)status.textContent='CONNECTED · ROTERMINAL';
    }catch(error){
      console.error(error);if(status)status.textContent='COULD NOT LOAD ALL DATA';
      const el=document.getElementById('metrics-grid');if(el)el.innerHTML='<div class="panel empty-state">RoTerminal data could not be loaded. Please try again in a moment. '+safe(error.message)+'</div>';
    }
  };
  document.getElementById('refresh-data')?.addEventListener('click',()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('pm-rt-')).forEach(k=>localStorage.removeItem(k));}catch{}location.reload();});
  if(document.body.dataset.page==='overview')loadOverview();
  if(document.body.dataset.page==='game')loadGame();
})();:'—'),
        row('Most expensive game pass',profile.store?.priciest_robux!=null?fmt(profile.store.priciest_robux)+' R
      const dataset=series.datasets?.[0];renderChart('player-chart',dataset);
      const daily=days.days||[];
      document.getElementById('daily-rows').innerHTML=daily.slice(0,30).map(d=>'<tr><td>'+safe(d.day)+'</td><td>'+fmt(d.average)+'</td><td>'+fmt(d.peak)+'</td><td>'+fmt(d.low)+'</td><td>'+fmt(d.visits_that_day)+'</td><td>'+(d.partial?'<span class="tag">PARTIAL</span>':safe(d.what_happened||'—'))+'</td></tr>').join('')||'<tr><td colspan="6">No daily history available.</td></tr>';
      const updateRows=updates.updates||profile.updates||[];
      document.getElementById('update-rows').innerHTML=updateRows.map(u=>'<tr><td>'+safe(date(u.at))+'</td><td>'+safe(u.title||'Game update')+'</td><td>'+fmt(u.versions_published??1)+'</td><td>'+(u.measuring?'<span class="tag">MEASURING</span>':pct(u.change??u.players_after_update))+'</td><td>'+fmt(u.measured_over_hours)+'h</td></tr>').join('')||'<tr><td colspan="5">No update history available on the public plan.</td></tr>';
      const places=charts.places||[];
      document.getElementById('chart-rows').innerHTML=places.slice(0,30).map(p=>'<tr><td>'+safe(p.chart)+'</td><td>'+safe(p.country_name||'Worldwide')+'</td><td>'+(p.place?'#'+fmt(p.place):'—')+'</td><td>'+(p.move==null?'—':(p.move>0?'<span class="positive">▲ '+fmt(p.move)+'</span>':p.move<0?'<span class="negative">▼ '+fmt(Math.abs(p.move))+'</span>':'—'))+'</td></tr>').join('')||'<tr><td colspan="4">This game is not currently listed on a tracked Roblox chart.</td></tr>';
      const latest=profile.as_of||new Date().toISOString();set('last-updated',date(latest));
      if(status)status.textContent='CONNECTED · ROTERMINAL';
    }catch(error){
      console.error(error);if(status)status.textContent='COULD NOT LOAD ALL DATA';
      const el=document.getElementById('metrics-grid');if(el)el.innerHTML='<div class="panel empty-state">RoTerminal data could not be loaded. Please try again in a moment. '+safe(error.message)+'</div>';
    }
  };
  document.getElementById('refresh-data')?.addEventListener('click',()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('pm-rt-')).forEach(k=>localStorage.removeItem(k));}catch{}location.reload();});
  if(document.body.dataset.page==='overview')loadOverview();
  if(document.body.dataset.page==='game')loadGame();
})();:'—'),
        row('Roblox total players online',fmt(profile.all_of_roblox?.playing_now)),
        row('Roblox 24h change',pct(profile.all_of_roblox?.change_24h))
      ].join('');
      const dataset=series.datasets?.[0];renderChart('player-chart',dataset);
      const daily=days.days||[];
      document.getElementById('daily-rows').innerHTML=daily.slice(0,30).map(d=>'<tr><td>'+safe(d.day)+'</td><td>'+fmt(d.average)+'</td><td>'+fmt(d.peak)+'</td><td>'+fmt(d.low)+'</td><td>'+fmt(d.visits_that_day)+'</td><td>'+(d.partial?'<span class="tag">PARTIAL</span>':safe(d.what_happened||'—'))+'</td></tr>').join('')||'<tr><td colspan="6">No daily history available.</td></tr>';
      const updateRows=updates.updates||profile.updates||[];
      document.getElementById('update-rows').innerHTML=updateRows.map(u=>'<tr><td>'+safe(date(u.at))+'</td><td>'+safe(u.title||'Game update')+'</td><td>'+fmt(u.versions_published??1)+'</td><td>'+(u.measuring?'<span class="tag">MEASURING</span>':pct(u.change??u.players_after_update))+'</td><td>'+fmt(u.measured_over_hours)+'h</td></tr>').join('')||'<tr><td colspan="5">No update history available on the public plan.</td></tr>';
      const places=charts.places||[];
      document.getElementById('chart-rows').innerHTML=places.slice(0,30).map(p=>'<tr><td>'+safe(p.chart)+'</td><td>'+safe(p.country_name||'Worldwide')+'</td><td>'+(p.place?'#'+fmt(p.place):'—')+'</td><td>'+(p.move==null?'—':(p.move>0?'<span class="positive">▲ '+fmt(p.move)+'</span>':p.move<0?'<span class="negative">▼ '+fmt(Math.abs(p.move))+'</span>':'—'))+'</td></tr>').join('')||'<tr><td colspan="4">This game is not currently listed on a tracked Roblox chart.</td></tr>';
      const latest=profile.as_of||new Date().toISOString();set('last-updated',date(latest));
      if(status)status.textContent='CONNECTED · ROTERMINAL';
    }catch(error){
      console.error(error);if(status)status.textContent='COULD NOT LOAD ALL DATA';
      const el=document.getElementById('metrics-grid');if(el)el.innerHTML='<div class="panel empty-state">RoTerminal data could not be loaded. Please try again in a moment. '+safe(error.message)+'</div>';
    }
  };
  document.getElementById('refresh-data')?.addEventListener('click',()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('pm-rt-')).forEach(k=>localStorage.removeItem(k));}catch{}location.reload();});
  if(document.body.dataset.page==='overview')loadOverview();
  if(document.body.dataset.page==='game')loadGame();
})();