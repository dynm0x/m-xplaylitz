/* m0xplaylitz v2.1.5 — device-safe Android layer */
(() => {
  const $ = id => document.getElementById(id);
  const esc215 = value => String(value ?? '').replace(/[&<>\"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
  const TAB_ORDER = ['home','search','playlist','settings'];
  const TAB_ROUTE = {home:'home',search:'search',playlist:'playlists',settings:'settings'};
  const intro = $('intro215');
  const native = window.M0xNative;
  const setStatus = full => { try { window.Android?.updateStatusBar?.(!!full); } catch(e){} };
  setStatus(false);
  if (intro && !sessionStorage.getItem('m0x-intro215')) {
    sessionStorage.setItem('m0x-intro215','1');
    setTimeout(() => { intro.classList.add('intro-out'); setTimeout(()=>intro.remove(),900); }, 1750);
  } else if (intro) intro.remove();

  /* Four-tab order and app-owned back handling. */
  window.handleAppBack = () => {
    const fp = $('fullPlayer215');
    if (fp?.classList.contains('open')) { closeFullPlayer(); return true; }
    const tab = window.m0xCurrentTab?.() || 'home';
    if (tab !== 'home') { window.m0xGoTab?.('home'); return true; }
    return true;
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' || e.key === 'Backspace' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { if (window.handleAppBack()) e.preventDefault(); } });

  /* Keep the two existing media elements and WebAudio gain nodes; poll on a stable 500ms clock. */
  window.checkCrossfade = () => {
    try {
      if (!crossfadeEnabled || isFading || currentIndex < 0 || !audioCtx || audioCtx.state !== 'running') return;
      const audio = audios[activeDeck], fade = Math.max(1, Number($('fadeRange')?.value || 4));
      if (!audio || audio.paused || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      if (audio.duration - audio.currentTime <= fade && tracks.length > 1) beginCrossfade(fade);
    } catch (e) { console.debug('crossfade check:',e); }
  };
  if (window.__m0xCrossfadePoll) clearInterval(window.__m0xCrossfadePoll);
  window.__m0xCrossfadePoll = setInterval(window.checkCrossfade,500);
  window.addEventListener('pointerdown', () => { try { if (audioCtx?.state === 'suspended') audioCtx.resume(); } catch(e){} }, {once:true});

  /* Selective Music/Download folder list supplied by the native MediaStore plugin. */
  const settings = $('settings21');
  if (settings) {
    const panel = document.createElement('div');
    panel.className='glass folder-select215';
    panel.innerHTML='<h3>Music Folder - Selective</h3><p class="folder-current215" id="folderCurrent215">Current Folder: All music</p><button id="findFolders215" class="primary-btn">Find Local Folder</button><div id="folderChoices215" role="radiogroup" aria-label="Choose local music folder"></div>';
    settings.appendChild(panel);
    const savedFolder215=localStorage.getItem('m0x_selected_folder'); if(savedFolder215) $('folderCurrent215').textContent='Current Folder: '+savedFolder215.split('/').pop();
    $('findFolders215').addEventListener('click', async () => {
      const plugin = window.Capacitor?.Plugins?.MusicScanner || window.Capacitor?.registerPlugin?.('MusicScanner');
      if (!plugin?.scanMusicFolders) { $('folderChoices215').innerHTML='<p>Folder selection is available in the Android APK.</p>'; return; }
      $('findFolders215').textContent='Scanning folders…';
      try {
        const result=await plugin.scanMusicFolders();
        window.onFoldersFound(result.folders || []);
      } catch(e) { $('folderChoices215').textContent='Could not scan folders: '+(e.message||e); }
      finally { $('findFolders215').textContent='Find Local Folder'; }
    });
    window.onFoldersFound = folders => {
      const saved=localStorage.getItem('m0x_selected_folder') || '';
      $('folderChoices215').innerHTML = folders.length ? folders.map((f,i)=>`<button class="folder-choice215" role="radio" aria-checked="${f.path===saved}" data-path="${esc215(f.path)}" data-name="${esc215(f.name)}"><span>📁</span><span class="folder-label215"><b>${esc215(f.name)}</b><small>${esc215(f.path)}</small></span><span class="folder-count215">${f.count}</span><span class="folder-check215">${f.path===saved?'✓':''}</span></button>`).join('') : '<p>No subfolders found in Music or Download.</p>';
    };
    $('folderChoices215').addEventListener('click', e => {
      const b=e.target.closest('[data-path]'); if(b) window.selectFolder(b.dataset.path,b.dataset.name);
    });
  }
  window.selectFolder = async (path,name) => {
    localStorage.setItem('m0x_selected_folder',path);
    $('folderCurrent215').textContent='Current Folder: '+name;
    $('folderChoices215').querySelectorAll('[data-path]').forEach(b=>{b.setAttribute('aria-checked',String(b.dataset.path===path));b.querySelector('.folder-check215').textContent=b.dataset.path===path?'✓':'';});
    const plugin=window.Capacitor?.Plugins?.MusicScanner;
    if(plugin?.scan) {
      try { const r=await plugin.scan({folder:path}); await addNativeTracks(r.tracks||[]); }
      catch(e){ console.warn('Selected folder scan failed',e); }
    }
    window.m0xGoTab?.('playlists');
    setTimeout(()=>document.querySelector('[data-open="local"]')?.click(),100);
  };

  /* Local file filter row; source path metadata is preserved from MediaStore. */
  const addLocalFilters = () => {
    const detail=document.getElementById('plDetail21');
    if(!detail || document.getElementById('localFilters215')) return;
    const bar=document.createElement('div'); bar.id='localFilters215'; bar.className='local-tools215';
    bar.innerHTML='<div class="local-pills215"><button class="active">All</button><button>Music</button><button>Downloads</button><button>moxplaylitz-music</button><button>Slp</button><button>365</button></div><button id="localShuffle215">Shuffle</button><button id="localPlay215" aria-label="Play local files">▶</button>';
    detail.appendChild(bar);
    bar.querySelectorAll('.local-pills215 button').forEach(b=>b.onclick=()=>{bar.querySelectorAll('button').forEach(x=>x.classList.remove('active'));b.classList.add('active');const q=b.textContent.toLowerCase();document.querySelectorAll('#plDetail21 .srow').forEach(row=>{const t=tracks.find(x=>x.id===row.dataset.id);row.hidden=!!(q!=='all'&&t&&!String(t.filePath||t.uri||'').toLowerCase().includes(q));});b.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});});
    $('localShuffle215').onclick=()=>{if(typeof playList==='function')playList(tracks.map(t=>t.id).sort(()=>Math.random()-.5));};
    $('localPlay215').onclick=()=>{if(tracks.length)playTrack(0);};
  };
  const watchLocal = new MutationObserver(()=>{ if(document.querySelector('#plDetail21 .dname')?.textContent==='Local Files') addLocalFilters(); });
  watchLocal.observe(document.body,{subtree:true,childList:true});

  /* Full-screen player: separate blurred background and square, uncropped cover. */
  const fp=$('fullPlayer215');
  window.openFullPlayer = () => {
    const track=tracks[currentIndex]; if(!track||!fp)return;
    const url=getArtworkURL(track);
    $('fpCover').src=url||'icons/glass-vinyl.png'; fp.querySelector('.fp-backdrop').style.backgroundImage=url?`url("${url}")`:'none';
    $('fpTitle').textContent=track.title||track.name||'Unknown title'; $('fpArtist').textContent=track.artist||'Unknown artist';
    fp.classList.add('open');fp.setAttribute('aria-hidden','false');setStatus(true);syncFullPlayer();
  };
  window.closeFullPlayer = () => { if(!fp)return;fp.classList.remove('open');fp.setAttribute('aria-hidden','true');setStatus(false); };
  const syncFullPlayer=()=>{if(!fp?.classList.contains('open'))return;const a=audios[activeDeck];$('fpElapsed').textContent=fmt(a.currentTime);$('fpDuration').textContent=fmt(a.duration);$('fpSeek').value=a.duration?Math.round(a.currentTime/a.duration*1000):0;};
  $('fpClose')?.addEventListener('click',closeFullPlayer);
  $('fpPlay')?.addEventListener('click',()=>togglePlay());
  $('fpPrev')?.addEventListener('click',()=>previous());
  $('fpNext')?.addEventListener('click',()=>next());
  $('fpSeek')?.addEventListener('input',e=>{const a=audios[activeDeck];if(a.duration)a.currentTime=a.duration*(+e.target.value/1000);});
  $('fpFav')?.addEventListener('click',()=>{const t=tracks[currentIndex];if(t)toggleFavorite(t.id);});
  ['fpShuffle','fpRepeat'].forEach(id=>$(id)?.addEventListener('click',()=>$(id).classList.toggle('active')));
  const fpTouch={};
  fp?.addEventListener('touchstart',e=>{fpTouch.y=e.touches[0].clientY;fpTouch.t=Date.now();},{passive:true});
  fp?.addEventListener('touchend',e=>{const dy=e.changedTouches[0].clientY-fpTouch.y;if(dy>150&&Date.now()-fpTouch.t<900)closeFullPlayer();},{passive:true});
  document.querySelector('.cover-wrap')?.addEventListener('click',openFullPlayer);
  document.querySelector('.bottom-player')?.addEventListener('click',e=>{if(!e.target.closest('button'))openFullPlayer();});
  document.addEventListener('timeupdate',syncFullPlayer);
  setInterval(syncFullPlayer,500);

  /* Correct the cover sizing and keep the phone safe-area padding on all sides. */
  document.documentElement.style.setProperty('--m0x-safe-top','env(safe-area-inset-top, 0px)');
  document.documentElement.style.setProperty('--m0x-safe-bottom','env(safe-area-inset-bottom, 0px)');
})();
