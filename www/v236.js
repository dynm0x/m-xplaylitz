/* m0xplaylitz v2.3.7 — Most Played, playlist artwork and cleaner premium UI. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const STATS_KEY = 'm0xplaylitz-play-history-v236';
let playHistory = [];
try { playHistory = JSON.parse(localStorage.getItem(STATS_KEY) || '[]') || []; } catch (_) { playHistory = []; }
const saveHistory = () => { try { localStorage.setItem(STATS_KEY, JSON.stringify(playHistory.slice(-5000))); } catch (_) {} };
let coverDbPromise;
function coverDB() {
  if (coverDbPromise) return coverDbPromise;
  coverDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open('m0xplaylitz-playlist-covers', 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains('covers')) req.result.createObjectStore('covers', { keyPath: 'name' }); };
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
  return coverDbPromise;
}
async function getPlaylistCover(name) {
  try { const d = await coverDB(); return await new Promise((resolve,reject)=>{ const r=d.transaction('covers').objectStore('covers').get(name); r.onsuccess=()=>resolve(r.result?.blob || null); r.onerror=()=>reject(r.error); }); } catch (_) { return null; }
}
async function putPlaylistCover(name, blob) {
  const d=await coverDB(); return new Promise((resolve,reject)=>{ const tx=d.transaction('covers','readwrite'); tx.objectStore('covers').put({name,blob}); tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); });
}
async function deletePlaylistCover(name) {
  try { const d=await coverDB(); await new Promise((resolve,reject)=>{ const tx=d.transaction('covers','readwrite'); tx.objectStore('covers').delete(name); tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); }); } catch (_) {}
}
async function renamePlaylistCover(oldName,newName) {
  const blob=await getPlaylistCover(oldName); if(blob){ await putPlaylistCover(newName,blob); await deletePlaylistCover(oldName); }
}
function topTracks(days) {
  const since=Date.now()-days*86400000, counts=new Map();
  for(const p of playHistory) if(p.at>=since) counts.set(p.id,(counts.get(p.id)||0)+1);
  return [...counts.entries()].map(([id,count])=>({track:tracks.find(t=>t.id===id),count})).filter(x=>x.track).sort((a,b)=>b.count-a.count).slice(0,5);
}
function mostPlayedMarkup(label,days) {
  const items=topTracks(days);
  return `<section class="mp-period glass"><div class="mp-head"><span class="mp-icon">▦</span><h3>5 Songs for <em>${label}</em></h3><span class="mp-caption">TOP 5</span></div><div class="mp-grid">${items.length?items.map(({track,count})=>{const i=tracks.findIndex(t=>t.id===track.id);const art=getArtworkURL(track)||getThumbURL(track);return `<button class="mp-song" data-mp-play="${i}" title="Play ${esc(track.title)}"><span class="mp-art">${art?`<img src="${art}" alt="">`:'♫'}</span><strong>${esc(track.title)}</strong><small>${esc(track.artist||'Unknown artist')}</small><span class="mp-count">${count} plays</span></button>`;}).join(''):'<p class="mp-empty">Play songs to build your listening chart.</p>'}</div></section>`;
}
function ensureMostPlayedHost() {
  const heading=document.querySelector('.section-heading'); if(!heading) return null;
  let host=$('mostPlayed236');
  if(!host){host=document.createElement('div');host.id='mostPlayed236';heading.insertAdjacentElement('afterend',host);}
  const eyebrow=heading.querySelector('.eyebrow'); if(eyebrow) eyebrow.textContent='YOUR LISTENING STATS';
  return host;
}
function renderMostPlayed236() {
  const host=ensureMostPlayedHost(); if(!host) return;
  host.innerHTML=`<div class="mp-title-row"><div><p class="eyebrow">YOUR LISTENING HISTORY</p><h2>Most <span>Played</span></h2></div><span class="mp-subtitle">Your top tracks, by period</span></div>${mostPlayedMarkup('Week',7)}${mostPlayedMarkup('Month',30)}${mostPlayedMarkup('Year',365)}`;
  host.querySelectorAll('[data-mp-play]').forEach(b=>b.onclick=()=>playTrack(Number(b.dataset.mpPlay)));
}

function playlistCardMarkup(name,ids,coverUrl) {
  const first=tracks.find(t=>ids.includes(t.id));
  const picks=ids.slice(0,4).map(id=>tracks.find(t=>t.id===id)).filter(Boolean);
  const collage=picks.map(t=>{const u=getArtworkURL(t)||getThumbURL(t);return u?`<img src="${u}" alt="">`:'<span>♫</span>';}).join('');
  const art=coverUrl||'';
  const style=Math.abs([...name].reduce((h,c)=>((h*31+c.charCodeAt(0))|0),7))%4;
  return `<article class="pl-card glass pl-style-${style}"><div class="pl-cover">${art?`<img src="${art}" alt="${esc(name)} cover">`:`<div class="pl-collage">${collage||'<span>♫</span>'}</div>`}<label class="pl-cover-edit" title="Choose cover photo">＋<input type="file" accept="image/*" data-pl-cover="${esc(name)}"></label></div><div class="pl-card-info"><strong>${esc(name)}</strong><span>${ids.length} ${ids.length===1?'song':'songs'}</span><div class="pl-card-actions"><button data-pl-open="${esc(name)}">Open</button><button data-pl-play="${esc(name)}">▶ Play</button><button data-pl-rename="${esc(name)}" aria-label="Rename">✎</button><button data-pl-delete="${esc(name)}" aria-label="Delete">×</button></div></div></article>`;
}
async function enhancePlaylistView() {
  if(view!=='playlists' || selectedPlaylist) return;
  const list=$('trackList'); if(!list) return;
  const names=Object.keys(playlists);
  const covers=await Promise.all(names.map(async n=>{const b=await getPlaylistCover(n);return [n,b?URL.createObjectURL(b):''];}));
  const urls=new Map(covers);
  // Avoid applying stale async results after the user navigates elsewhere.
  if(view!=='playlists'||selectedPlaylist) return;
  list.innerHTML=`<div class="pl-toolbar"><div><p class="eyebrow">YOUR COLLECTION</p><h3>Your playlists</h3></div><button class="primary-btn" id="createPlaylist236">＋ New playlist</button></div><div class="pl-grid">${names.map(n=>playlistCardMarkup(n,playlists[n]||[],urls.get(n)||'')).join('')}</div>`;
  $('createPlaylist236').onclick=createPlaylist;
  list.querySelectorAll('[data-pl-cover]').forEach(input=>input.onchange=async()=>{const file=input.files&&input.files[0];if(!file)return; if(!file.type.startsWith('image/')){alert('Choose an image file.');return;} await putPlaylistCover(input.dataset.plCover,file); render();});
  list.querySelectorAll('[data-pl-open]').forEach(b=>b.onclick=()=>{selectedPlaylist=b.dataset.plOpen;render();});
  list.querySelectorAll('[data-pl-play]').forEach(b=>b.onclick=()=>playPlaylist(b.dataset.plPlay));
  list.querySelectorAll('[data-pl-rename]').forEach(b=>b.onclick=async()=>{const old=b.dataset.plRename;const next=prompt('Rename playlist:',old);if(!next||!next.trim()||next.trim()===old||playlists[next.trim()])return;const n=next.trim();playlists[n]=playlists[old];delete playlists[old];savePlaylists();await renamePlaylistCover(old,n);render();});
  list.querySelectorAll('[data-pl-delete]').forEach(b=>b.onclick=async()=>{const n=b.dataset.plDelete;if(!confirm(`Delete playlist “${n}”?`))return;delete playlists[n];savePlaylists();await deletePlaylistCover(n);render();});
}
const originalRender236=render;
render=function(){ originalRender236(); renderMostPlayed236(); if(view==='playlists'&&!selectedPlaylist) setTimeout(enhancePlaylistView,0); };
// Keep the charts fresh when the user switches tabs or completes playback.
const originalPushRecent236=pushRecent;
pushRecent=function(id){
  originalPushRecent236(id);
  playHistory.push({id,at:Date.now()});
  if(playHistory.length>5000) playHistory=playHistory.slice(-5000);
  saveHistory(); renderMostPlayed236();
};
})();
