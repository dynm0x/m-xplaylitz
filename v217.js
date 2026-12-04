/* m0xplaylitz v2.1.7 — exactly one Full Player; Player 2 removed */
'use strict';
let isFullPlayerOpen = false;
(() => {
  const el = id => document.getElementById(id);
  const player = el('fullPlayer');
  // HARD DISABLE legacy Player 2 (.np), injected by v18.js.
  // v18 used to assign mini-track.onclick and opened a second overlay.
  const legacyPlayer2 = document.querySelector('.np');
  if (legacyPlayer2) {
    legacyPlayer2.classList.remove('open');
    legacyPlayer2.setAttribute('aria-hidden', 'true');
    legacyPlayer2.style.display = 'none';
    legacyPlayer2.style.visibility = 'hidden';
    legacyPlayer2.style.pointerEvents = 'none';
  }
  const miniTrack = el('miniPlayer')?.querySelector('.mini-track');
  if (miniTrack) miniTrack.onclick = null;

  if (!player) return;
  const safe = fn => { try { fn(); } catch (err) { console.warn('[m0xplaylitz player]', err); } };
  const activeAudio = () => (typeof audios !== 'undefined' && audios[activeDeck]) || el('audioA');
  const getTrack = supplied => supplied && typeof supplied === 'object' ? supplied : (typeof tracks !== 'undefined' ? tracks[currentIndex] : null);
  const artwork = track => {
    if (!track) return '';
    try { if (typeof getArtworkURL === 'function') return getArtworkURL(track) || (typeof track.img === 'string' ? track.img : ''); } catch (_) {}
    return typeof track.img === 'string' ? track.img : (typeof track.artwork === 'string' ? track.artwork : '');
  };
  const fmtTime = seconds => Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2,'0')}` : '0:00';
  let lastKey = '';

  function updateFullPlayer(song) {
    const track = getTrack(song);
    if (!track) return;
    const key = String(track.id ?? track.title ?? currentIndex);
    if (key !== lastKey) {
      lastKey = key;
      const src = artwork(track);
      el('fpBg').src = src;
      el('fpBg').style.visibility = src ? 'visible' : 'hidden';
      el('fpTitle').textContent = track.title || track.name || 'Unknown title';
      el('fpArtist').textContent = track.artist || 'Unknown artist';
      const favorite = typeof favorites !== 'undefined' && favorites.has(track.id);
      el('fpFav').textContent = favorite ? '♥' : '♡';
      el('fpFav').classList.toggle('is-favorite', !!favorite);
      paintQueue();
    }
    const audio = activeAudio();
    if (audio) {
      const duration = Number.isFinite(audio.duration) ? audio.duration : (track.duration || 0);
      el('fpCurrent').textContent = fmtTime(audio.currentTime || 0);
      el('fpRemaining').textContent = duration ? `-${fmtTime(Math.max(0, duration - (audio.currentTime || 0)))}` : '0:00';
      el('fpSeek').value = duration ? Math.round((audio.currentTime / duration) * 1000) : 0;
      el('fpPlay').textContent = audio.paused ? '▶' : 'Ⅱ';
      el('fpPlay').setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
    }
  }
  function paintQueue() {
    const items = el('fpQueueItems');
    if (!items || typeof tracks === 'undefined') return;
    const upcoming = (typeof queue !== 'undefined' && queue.length)
      ? queue.slice(0, 6).map(index => tracks[index]).filter(Boolean)
      : tracks.slice(Math.max(0, currentIndex + 1), Math.max(0, currentIndex + 7));
    el('fpNextLabel').textContent = upcoming.length ? `Next up · ${upcoming[0].title || upcoming[0].name || 'Unknown title'}` : 'Next up · End of queue';
    items.innerHTML = upcoming.length ? upcoming.map(track => {
      const art = artwork(track).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
      const title = String(track.title || track.name || 'Unknown title').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const artist = String(track.artist || 'Unknown artist').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      return `<div class="fp217-queue-row"><img src="${art}" alt=""><div><b>${title}</b><small>${artist}</small></div></div>`;
    }).join('') : '<p>No more songs queued.</p>';
  }
  function openFullPlayer(song) {
    if (isFullPlayerOpen) { updateFullPlayer(song); return; }
    if (!getTrack(song)) return;
    isFullPlayerOpen = true;
    updateFullPlayer(song);
    player.style.display = 'flex';
    player.setAttribute('aria-hidden', 'false');
    document.body.classList.add('fp217-open');
    if (el('miniPlayer')) el('miniPlayer').style.display = 'none';
    if (window.Android && typeof window.Android.updateStatusBar === 'function') safe(() => window.Android.updateStatusBar(false));
    if (window.M0xNative && typeof window.M0xNative.setStatusBar === 'function') safe(() => window.M0xNative.setStatusBar(false));
  }
  function closeFullPlayer() {
    if (!isFullPlayerOpen) return;
    isFullPlayerOpen = false;
    player.style.display = 'none';
    player.setAttribute('aria-hidden', 'true');
    el('fpQueue').classList.remove('open');
    el('fpQueue').setAttribute('aria-hidden', 'true');
    document.body.classList.remove('fp217-open');
    if (el('miniPlayer')) el('miniPlayer').style.display = '';
    if (window.Android && typeof window.Android.updateStatusBar === 'function') safe(() => window.Android.updateStatusBar(true));
    if (window.M0xNative && typeof window.M0xNative.setStatusBar === 'function') safe(() => window.M0xNative.setStatusBar(true));
  }
  function openQueue() {
    const q = el('fpQueue');
    const opening = !q.classList.contains('open');
    q.classList.toggle('open', opening);
    q.setAttribute('aria-hidden', String(!opening));
    if (opening) paintQueue();
  }
  window.openFullPlayer = openFullPlayer;
  window.updateFullPlayer = updateFullPlayer;
  window.closeFullPlayer = closeFullPlayer;
  window.openQueue = openQueue;

  // Mini-player's track area opens Player 1 only; its transport buttons remain independent.
  el('miniPlayer')?.querySelector('.mini-track')?.addEventListener('click', () => openFullPlayer());
  el('fpClose').addEventListener('click', closeFullPlayer);
  el('fpMore').addEventListener('click', () => { if (typeof openAddToPlaylist === 'function' && typeof tracks !== 'undefined' && tracks[currentIndex]) openAddToPlaylist(tracks[currentIndex].id); });
  el('fpAdd').addEventListener('click', () => { if (typeof openAddToPlaylist === 'function' && typeof tracks !== 'undefined' && tracks[currentIndex]) openAddToPlaylist(tracks[currentIndex].id); });
  el('fpFav').addEventListener('click', () => { if (typeof tracks !== 'undefined' && tracks[currentIndex] && typeof toggleFavorite === 'function') { toggleFavorite(tracks[currentIndex].id); lastKey = ''; updateFullPlayer(); } });
  el('fpPlay').addEventListener('click', () => { if (typeof togglePlay === 'function') togglePlay(); setTimeout(updateFullPlayer, 60); });
  el('fpPrev').addEventListener('click', () => { if (typeof previous === 'function') previous(); lastKey = ''; setTimeout(updateFullPlayer, 180); });
  el('fpNext').addEventListener('click', () => { if (typeof next === 'function') next(); lastKey = ''; setTimeout(updateFullPlayer, 180); });
  el('fpShuffle').addEventListener('click', () => el('shuffleBtn')?.click());
  el('fpRepeat').addEventListener('click', () => el('repeatBtn')?.click());
  el('fpSeek').addEventListener('input', event => { const audio = activeAudio(); if (audio && Number.isFinite(audio.duration)) audio.currentTime = (Number(event.target.value) / 1000) * audio.duration; updateFullPlayer(); });
  el('fpQueueItems').addEventListener('click', event => { const row = event.target.closest('.fp217-queue-row'); if (!row) return; });
  // Refresh the single player whenever the app changes its current song or playback time.
  ['audioA','audioB'].forEach(id => { const audio = el(id); ['timeupdate','durationchange','play','pause','loadedmetadata'].forEach(type => audio?.addEventListener(type, () => { if (isFullPlayerOpen) updateFullPlayer(); })); });
  document.addEventListener('keydown', event => { if (isFullPlayerOpen && (event.key === 'Escape' || event.key === 'Backspace')) { event.preventDefault(); closeFullPlayer(); } });
  let touchY = 0, touchX = 0, touchAt = 0;
  player.addEventListener('touchstart', event => { const t = event.changedTouches[0]; touchY = t.clientY; touchX = t.clientX; touchAt = Date.now(); }, {passive:true});
  player.addEventListener('touchend', event => { const t = event.changedTouches[0]; const dy = t.clientY - touchY; const dx = Math.abs(t.clientX - touchX); if (dy > 150 && dy > dx * 1.35 && Date.now() - touchAt < 700 && !event.target.closest('button,input,#fpQueue')) closeFullPlayer(); }, {passive:true});
  setInterval(() => { if (isFullPlayerOpen) updateFullPlayer(); }, 400);
})();
