/* m0xplaylitz v2.3.6 — home listening charts, playlist art identity, settings refresh. */
(() => {
  'use strict';
  const $ = (s, r=document) => r.querySelector(s);
  const LS = localStorage, KEY = 'm0xplaylitz-play-history-v236';
  const palettes = [
    ['#ff512f','#dd2476'],['#4776e6','#8e54e9'],['#11998e','#38ef7d'],
    ['#fc4a1a','#f7b733'],['#654ea3','#eaafc8'],['#00c6ff','#0072ff'],
    ['#ee0979','#ff6a00'],['#232526','#414345'],['#834d9b','#d04ed6']
  ];
  const fontStyles = [
    'wide','editorial','condensed','rounded','mono','serif','bold'
  ];
  const hash = str => [...String(str)].reduce((h,c)=>((h*31)+c.charCodeAt(0))>>>0,7);
  const readHistory = () => { try { return JSON.parse(LS.getItem(KEY)||'[]').filter(x=>x&&x.id&&Number.isFinite(x.at)); } catch { return []; } };
  const saveHistory = h => { try { LS.setItem(KEY, JSON.stringify(h.slice(-5000))); } catch {} };
  const record = id => { if (!id) return; const h=readHistory(); h.push({id,at:Date.now()}); saveHistory(h); };
  if (typeof pushRecent === 'function') {
    const oldPushRecent = pushRecent;
    pushRecent = function(id){ record(id); return oldPushRecent.apply(this,arguments); };
  }

  /* Home: Most Played replaces the old mood/recommendation framing.
     Week/month/year counts begin accumulating after this version is installed. */
  function makeHomeCharts() {
    const home=$('#home19'); if(!home) return;
    const oldLabels=[...home.querySelectorAll('h2')];
    oldLabels.forEach(h=>{ if(/recommendation|picked for you/i.test(h.textContent)) h.remove(); });
    const q=$('.q19',home);
    if(q && !$('#m236Charts',home)){
      const section=document.createElement('section'); section.id='m236Charts'; section.className='m236-charts';
      section.innerHTML=`<div class="m236-head"><div><span>YOUR LISTENING HISTORY</span><h2>Most Played</h2></div><span class="m236-live">LOCAL STATS</span></div>
      <div class="m236-periods"><button class="on" data-period="week">This week</button><button data-period="month">This month</button><button data-period="year">This year</button></div>
      <div class="m236-chart-list" id="m236ChartList"></div>`;
      q.insertAdjacentElement('afterend',section);
      section.addEventListener('click',e=>{
        const b=e.target.closest('[data-period]'); if(!b)return;
        section.querySelectorAll('[data-period]').forEach(x=>x.classList.toggle('on',x===b));
        paintCharts(b.dataset.period);
      });
    }
    paintCharts('week');
  }
  function paintCharts(period='week'){
    const target=$('#m236ChartList'); if(!target)return;
    const now=new Date(), start=new Date(now);
    if(period==='week'){const day=(start.getDay()+6)%7;start.setDate(start.getDate()-day);start.setHours(0,0,0,0);}
    else if(period==='month'){start.setDate(1);start.setHours(0,0,0,0);}
    else {start.setMonth(0,1);start.setHours(0,0,0,0);}
    const from=start.getTime(), counts=new Map();
    readHistory().filter(x=>x.at>=from).forEach(x=>counts.set(x.id,(counts.get(x.id)||0)+1));
    const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,5);
    const list=top.map(([id,n])=>({t:(typeof tracks!=='undefined'?tracks:[]).find(t=>String(t.id)===String(id)),n})).filter(x=>x.t);
    if(!list.length){target.innerHTML='<div class="m236-empty">Your top tracks will appear here as you listen. This chart starts collecting plays from v2.3.6.</div>';return;}
    target.innerHTML=list.map(({t,n},i)=>{
      const art=window.getThumbURL?getThumbURL(t):'';
      return `<button class="m236-track" data-track-id="${String(t.id).replace(/"/g,'&quot;')}"><span class="m236-rank">${i+1}</span><span class="m236-art" ${art?`style="background-image:url('${art.replace(/'/g,'%27')}')"`:''}>${art?'':'♫'}</span><span class="m236-info"><b>${safe(t.title)}</b><small>${safe(t.artist||'Unknown artist')}</small></span><span class="m236-count">${n} plays</span></button>`;
    }).join('');
    target.querySelectorAll('[data-track-id]').forEach(b=>b.addEventListener('click',()=>{
      const i=(typeof tracks!=='undefined'?tracks:[]).findIndex(t=>String(t.id)===b.dataset.trackId);
      if(i>=0&&typeof window.playTrack==='function') window.playTrack(i);
    }));
  }
  function safe(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

  /* Refresh charts after the normal app render without touching audio/file logic. */
  if(typeof render==='function'){
    const baseRender=render;
    render=function(){const out=baseRender.apply(this,arguments);makeHomeCharts();return out;};
  }
  makeHomeCharts();
  const oldMood=document.querySelector('.section-heading .eyebrow'); if(oldMood && /made for your mood/i.test(oldMood.textContent)) oldMood.textContent='MOST PLAYED';

  /* Playlist cover/title treatment: preserve existing artwork, add a soft random
     gradient and a stable per-playlist title style. */
  function decoratePlaylists(){
    const lib=$('#lib21'); if(!lib)return;
    lib.querySelectorAll('.pl21').forEach(card=>{
      const title=$('b',card); if(!title)return;
      const name=title.textContent.trim(), h=hash(name), p=palettes[h%palettes.length], f=fontStyles[Math.floor(h/11)%fontStyles.length];
      card.style.setProperty('--pl-grad-a',p[0]); card.style.setProperty('--pl-grad-b',p[1]);
      card.dataset.titleFont=f;
      card.classList.add('pl236');
      const cv=$('.cv',card); if(cv) cv.classList.add('pl236-cover');
      title.classList.add('pl236-title'); title.style.color=p[0]; title.style.textShadow='0 1px 16px rgba(0,0,0,.35)';
    });
  }
  const lib=$('#lib21');
  if(lib){new MutationObserver(decoratePlaylists).observe(lib,{childList:true,subtree:true});decoratePlaylists();}

  /* Settings: make the existing music-folder action explicit and easy to find.
     It intentionally reuses the established folder picker/scanner entry point. */
  const settings=$('#settings21');
  if(settings){
    const scan=$('#set21scan');
    if(scan){
      scan.innerHTML='<span class="s236-icon">▣</span><span class="s236-copy"><b>Selected music folders</b><small>Choose folders, include subfolders, or scan all music</small></span><span class="s236-chevron">›</span>';
      scan.classList.add('s236-folder-action');
      scan.setAttribute('aria-label','Manage selected music folders');
    }
    settings.classList.add('settings236');
    const h=$('h2',settings); if(h) h.textContent='Settings';
    const more=$('.set21',settings);
    if(more) more.insertAdjacentHTML('afterbegin','<div class="s236-settings-intro"><span>PERSONALIZE YOUR PLAYER</span><p>Manage your library, playback and appearance.</p></div>');
  }

  /* The full-screen player already exists; this class activates the refreshed
     glass presentation while retaining its lyrics, queue and transport handlers. */
  const np=$('.np');
  if(np){
    np.classList.add('np236');
    const art=$('#npArt');
    if(art) art.setAttribute('aria-label','Album artwork');
  }
})();
