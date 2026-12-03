(() => {
'use strict';
const $ = id => document.getElementById(id);
const AUDIO_EXT = /\.(mp3|m4a|wav|flac|ogg|aac)$/i;
let songs = [], current = -1, activeDeck = 0, deckBusy = false;
let tab = 'all', folderFilter = 'all', shuffle = false, repeat = false;
let fadeSeconds = 3, audioCtx = null, gains = [], sourceNodes = [];
const decks = [$('audioA'), $('audioB')];
const favs = new Set(JSON.parse(localStorage.getItem('m0x_favs') || '[]'));
let recent = JSON.parse(localStorage.getItem('m0x_recent') || '[]');
let playlists = JSON.parse(localStorage.getItem('m0x_playlists') || '[]');
let folderMap = {};

function cleanSong(fileName) {
  let clean = fileName.replace(/SpotiDown\.App\s*-\s*/gi,'').replace(/SpotiDown\s*-\s*/gi,'')
    .replace(/\.(mp3|m4a|wav|flac|ogg|aac)$/i,'').replace(/_/g,' ')
    .replace(/\s+\((official video|official audio|lyrics?|audio|video).*?\)/gi,'').trim();
  let title = clean, artist = 'Unknown Artist';
  const p = clean.split(' - ');
  if (p.length > 1) { artist = p.shift().trim() || artist; title = p.join(' - ').trim(); }
  const fixes = [
    [/something just like/i,'Something Just Like This','The Chainsmokers & Coldplay'],
    [/^2002$/i,'2002','Anne-Marie'],
    [/sit still/i,'Sit Still, Look Pretty','Daya'],
    [/this girl/i,'This Girl','Kungs']
  ];
  for (const [re,t,a] of fixes) if(re.test(title)){title=t;artist=a;break;}
  return {title,artist};
}
function persist(){localStorage.setItem('m0x_favs',JSON.stringify([...favs]));localStorage.setItem('m0x_recent',JSON.stringify(recent.slice(0,100)));localStorage.setItem('m0x_playlists',JSON.stringify(playlists));}
function fmt(s){if(!Number.isFinite(s))return '0:00';return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function revokeSongs(){songs.forEach(s=>{if(s.url)URL.revokeObjectURL(s.url)});}
$('scanBtn').onclick=()=>$('folderPicker').click();
$('changeFolder').onclick=()=>$('folderPicker').click();
$('folderPicker').addEventListener('change',e=>{
  const files=[...e.target.files].filter(f=>AUDIO_EXT.test(f.name));
  if(!files.length){$('scanStatus').textContent='No supported music files found.';return;}
  revokeSongs();songs=[];folderMap={};folderFilter='all';
  const top=files[0].webkitRelativePath?.split('/')[0]||'Selected folder';
  const seen=new Set();
  for(const file of files){
    const path=file.webkitRelativePath||file.name;
    const key=path.toLowerCase();
    if(seen.has(key))continue;seen.add(key);
    const parts=path.split('/');const folder=parts.length>2?parts.slice(1,-1).join('/'):(parts[0]===top?top:'Music');
    const meta=cleanSong(file.name);
    const song={id:key+'|'+file.size+'|'+file.lastModified,title:meta.title,artist:meta.artist,fileName:file.name,path,folder,url:URL.createObjectURL(file),size:file.size};
    songs.push(song);(folderMap[folder]??=[]).push(song);
  }
  $('folderName').textContent='📁 '+top;$('folderPath').textContent=`${songs.length} songs • selected folder /${top}`;
  $('scanStatus').textContent=`Ready • ${songs.length} music files scanned`;
  $('folderPanel').hidden=false;renderChips();tab='all';setTab('all');render();
  e.target.value='';
});
function renderChips(){
  const wrap=$('folderChips');wrap.innerHTML='';
  [['all','All folders',songs.length],...Object.entries(folderMap).map(([n,a])=>[n,n,a.length])].forEach(([id,name,count])=>{
    const b=document.createElement('button');b.textContent=`${id==='all'?'▦':'📁'} ${name} (${count})`;b.className=folderFilter===id?'active':'';
    b.onclick=()=>{folderFilter=id;renderChips();render();};wrap.append(b);
  });
}
function setTab(t){tab=t;document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===t));$('folderPanel').hidden=t!=='folders';$('listHeading').textContent=({all:'All music',fav:'Favorites',recent:'Recently played',playlists:'Playlists',folders:'Folders'})[t]||'Library';render();}
$('tabs').addEventListener('click',e=>{const b=e.target.closest('.tab');if(b)setTab(b.dataset.tab);});
$('search').addEventListener('input',render);
function visibleSongs(){
 let arr=songs;
 if(tab==='fav')arr=arr.filter(s=>favs.has(s.id));
 if(tab==='recent')arr=recent.map(id=>songs.find(s=>s.id===id)).filter(Boolean);
 if(tab==='folders'&&folderFilter!=='all')arr=arr.filter(s=>s.folder===folderFilter);
 if(tab==='playlists')arr=[]; 
 const q=$('search').value.trim().toLowerCase();
 if(q)arr=arr.filter(s=>(s.title+' '+s.artist+' '+s.folder).toLowerCase().includes(q));
 return arr;
}
function render(){
 const list=$('songList');list.innerHTML='';
 if(tab==='playlists'){renderPlaylists(list);$('songCount').textContent=playlists.length+' playlists';return;}
 const arr=visibleSongs();$('songCount').textContent=arr.length+' songs';
 if(!arr.length){list.innerHTML='<div class="empty">♫<b>Nothing here yet</b><span>Scan a folder or change your filter.</span></div>';return;}
 const frag=document.createDocumentFragment();
 arr.forEach(s=>{
  const row=document.createElement('div');row.className='song-item';
  row.innerHTML=`<div class="song-artwork">♫</div><div class="song-meta"><b>${esc(s.title)}</b><span>${esc(s.artist)} · 📁 ${esc(s.folder)}</span></div><div class="song-actions"><button aria-label="Favorite">${favs.has(s.id)?'♥':'♡'}</button><button aria-label="Play">▶</button></div>`;
  row.querySelector('[aria-label="Favorite"]').onclick=()=>{favs.has(s.id)?favs.delete(s.id):favs.add(s.id);persist();render();};
  row.querySelector('[aria-label="Play"]').onclick=()=>playSong(s);
  row.querySelector('.song-meta').onclick=()=>playSong(s);
  frag.append(row);
 });list.append(frag);
}
function renderPlaylists(list){
 if(!playlists.length){list.innerHTML='<div class="empty">♫<b>No playlists yet</b><span>Create one to organize your music.</span><button class="primary" id="createPlaylist">＋ New playlist</button></div>';list.querySelector('button').onclick=createPlaylist;return;}
 playlists.forEach(p=>{const el=document.createElement('div');el.className='song-item';el.innerHTML=`<div class="song-artwork">☷</div><div class="song-meta"><b>${esc(p.name)}</b><span>${p.ids.length} saved tracks</span></div><button class="small">Open</button>`;el.querySelector('button').onclick=()=>{const tracks=p.ids.map(id=>songs.find(s=>s.id===id)).filter(Boolean);showQueue(tracks,p.name);};list.append(el);});
 const b=document.createElement('button');b.className='primary';b.textContent='＋ New playlist';b.onclick=createPlaylist;list.prepend(b);
}
function createPlaylist(){const name=prompt('Playlist name');if(!name?.trim())return;playlists.push({id:Date.now(),name:name.trim(),ids:[]});persist();render();}
function showQueue(items,name){const list=$('songList');list.innerHTML='';$('listHeading').textContent=name;items.forEach(s=>{const d=document.createElement('div');d.className='song-item';d.innerHTML=`<div class="song-artwork">♫</div><div class="song-meta"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span></div><button class="play-small">▶</button>`;d.querySelector('button').onclick=()=>playSong(s);list.append(d);});}
function setupAudio(){
 if(audioCtx)return;
 const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
 audioCtx=new C();
 decks.forEach((a,i)=>{const src=audioCtx.createMediaElementSource(a);const g=audioCtx.createGain();src.connect(g).connect(audioCtx.destination);sourceNodes[i]=src;gains[i]=g;g.gain.value=i===0?1:0;});
}
function setDeckGain(i,v,duration=0){if(!audioCtx||!gains[i])return;const p=gains[i].gain;p.cancelScheduledValues(audioCtx.currentTime);p.setValueAtTime(p.value,audioCtx.currentTime);if(duration>0)p.linearRampToValueAtTime(v,audioCtx.currentTime+duration);else p.setValueAtTime(v,audioCtx.currentTime);}
async function playSong(song){
 const idx=songs.findIndex(s=>s.id===song.id);if(idx<0)return;current=idx;
 const next=activeDeck;decks[next].src=song.url;decks[next].load();
 setupAudio();if(audioCtx?.state==='suspended')await audioCtx.resume();
 try{await decks[next].play();}catch(err){$('scanStatus').textContent='Playback could not start. Tap play again.';return;}
 if(gains.length){setDeckGain(next,0);setDeckGain(next,1,Math.max(.01,fadeSeconds));setDeckGain(1-next,0,Math.max(.01,fadeSeconds));}
 activeDeck=next;recent=[song.id,...recent.filter(x=>x!==song.id)].slice(0,100);persist();
 updatePlayer(song);$('miniPlayer').hidden=false;$('player').hidden=true;render();
}
function updatePlayer(s){$('playerTitle').textContent=s.title;$('playerArtist').textContent=s.artist;$('miniTitle').textContent=s.title;$('miniArtist').textContent=s.artist;$('playerFav').textContent=favs.has(s.id)?'♥':'♡';if('mediaSession'in navigator&&'MediaMetadata'in window){navigator.mediaSession.metadata=new MediaMetadata({title:s.title,artist:s.artist,album:'m0xplaylitz'});}}
function togglePlay(){const a=decks[activeDeck];if(!a.src)return;if(a.paused)a.play();else a.pause();updatePlayButtons();}
function updatePlayButtons(){const paused=decks[activeDeck].paused;$('playBtn').textContent=paused?'▶':'Ⅱ';$('miniPlay').textContent=paused?'▶':'Ⅱ';}
function nextSong(){if(!songs.length)return;let n;if(shuffle)n=Math.floor(Math.random()*songs.length);else n=(current+1)%songs.length;playSong(songs[n]);}
function prevSong(){if(decks[activeDeck].currentTime>3){decks[activeDeck].currentTime=0;return;}playSong(songs[(current-1+songs.length)%songs.length]);}
decks.forEach((a,i)=>{a.addEventListener('timeupdate',()=>{if(i!==activeDeck)return;const d=a.duration||0;$('seek').value=d?a.currentTime/d*1000:0;$('elapsed').textContent=fmt(a.currentTime);$('duration').textContent=fmt(d);if(fadeSeconds>0&&d&&d-a.currentTime<=fadeSeconds+0.15&&!deckBusy&&current>=0){deckBusy=true;const next=(current+1)%songs.length;if(next!==current)playSong(songs[next]).finally?.(()=>{});setTimeout(()=>deckBusy=false,fadeSeconds*1000+500);}});a.addEventListener('play',updatePlayButtons);a.addEventListener('pause',updatePlayButtons);a.addEventListener('ended',()=>{if(i===activeDeck&&repeat) {a.currentTime=0;a.play();} else if(i===activeDeck&&fadeSeconds===0)nextSong();});});
$('seek').oninput=e=>{const a=decks[activeDeck];if(a.duration)a.currentTime=a.duration*(+e.target.value/1000);};
$('playBtn').onclick=togglePlay;$('miniPlay').onclick=togglePlay;$('nextBtn').onclick=nextSong;$('prevBtn').onclick=prevSong;
$('shuffleBtn').onclick=()=>{$('shuffleBtn').style.color=(shuffle=!shuffle)?'#ff744a':'white';};
$('repeatBtn').onclick=()=>{$('repeatBtn').style.color=(repeat=!repeat)?'#ff744a':'white';};
$('fadeRange').oninput=e=>{fadeSeconds=+e.target.value;$('fadeLabel').textContent=fadeSeconds.toFixed(1)+'s';};
$('playerFav').onclick=()=>{if(current<0)return;const id=songs[current].id;favs.has(id)?favs.delete(id):favs.add(id);persist();$('playerFav').textContent=favs.has(id)?'♥':'♡';render();};
$('openPlayer').onclick=()=>{$('player').hidden=false;};$('closePlayer').onclick=()=>{$('player').hidden=true;};
$('settingsBtn').onclick=()=>alert('m0xplaylitz 2.0.0 · Offline local music player');
$('queueBtn').onclick=()=>alert('Queue: '+songs.length+' scanned tracks');
$('search').addEventListener('focus',()=>{if(tab==='playlists')setTab('all');});
$('folderPanel').hidden=true;
})();