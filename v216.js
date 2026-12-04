/* m0xplaylitz v2.1.6 — immersive Full Player behavior */
(() => {
  const $ = id => document.getElementById(id);
  const fp = $('fullPlayer215');
  if (!fp) return;
  let lastTrackKey = '';
  const artworkFor = track => {
    try { return typeof getArtworkURL === 'function' ? getArtworkURL(track) : (track?.artwork || track?.cover || ''); }
    catch (_) { return ''; }
  };
  const paintTrack = () => {
    if (!fp.classList.contains('open') || !Array.isArray(window.tracks)) return;
    const track = tracks[currentIndex];
    if (!track) return;
    const key = String(track.id ?? currentIndex);
    const src = artworkFor(track);
    if (key !== lastTrackKey) {
      lastTrackKey = key;
      $('fpTitle').textContent = track.title || track.name || 'Unknown title';
      $('fpArtist').textContent = track.artist || 'Unknown artist';
      $('fpCover').src = src || 'icons/glass-vinyl.png';
      fp.querySelector('.fp-backdrop').style.backgroundImage = src ? `url("${src}")` : 'none';
      paintQueue();
    }
    const audio = Array.isArray(window.audios) ? audios[activeDeck] : null;
    if (audio) {
      $('fpElapsed').textContent = typeof fmt === 'function' ? fmt(audio.currentTime) : '0:00';
      $('fpDuration').textContent = typeof fmt === 'function' ? fmt(audio.duration) : '0:00';
      $('fpSeek').value = audio.duration ? Math.round(audio.currentTime / audio.duration * 1000) : 0;
      $('fpPlay').textContent = audio.paused ? '▶' : 'Ⅱ';
      $('fpPlay').setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
    }
  };
  function paintQueue() {
    const list = $('fpQueueItems');
    if (!list || !Array.isArray(window.tracks)) return;
    const upcoming = tracks.slice(currentIndex + 1, currentIndex + 7);
    $('fpNextTrack').textContent = upcoming.length
      ? `Next up · ${upcoming[0].title || upcoming[0].name || 'Unknown title'}`
      : 'Next up · End of queue';
    list.innerHTML = upcoming.length ? upcoming.map((t, i) => {
      const title = String(t.title || t.name || 'Unknown title').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const artist = String(t.artist || 'Unknown artist').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const art = artworkFor(t);
      return `<div class="fp-queue-row"><img src="${art || 'icons/glass-vinyl.png'}" alt=""><div><b>${title}</b><small>${artist}</small></div></div>`;
    }).join('') : '<p class="fp-queue-empty">No more songs queued.</p>';
  }
  const originalOpen = window.openFullPlayer;
  window.openFullPlayer = () => {
    if (typeof originalOpen === 'function') originalOpen();
    lastTrackKey = '';
    paintTrack();
    document.body.classList.add('m0x-full-player-open');
  };
  const originalClose = window.closeFullPlayer;
  window.closeFullPlayer = () => {
    if (typeof originalClose === 'function') originalClose();
    fp.querySelector('#fpQueue')?.classList.remove('open');
    document.body.classList.remove('m0x-full-player-open');
  };
  $('fpQueueToggle')?.addEventListener('click', () => {
    const q = $('fpQueue');
    const open = q.classList.toggle('open');
    q.setAttribute('aria-hidden', String(!open));
  });
  $('fpAdd')?.addEventListener('click', () => {
    if (typeof window.openAddToPlaylist === 'function') window.openAddToPlaylist();
  });
  $('fpMore')?.addEventListener('click', () => {
    if (typeof window.openAddToPlaylist === 'function') window.openAddToPlaylist();
  });
  $('fpPlay')?.addEventListener('click', () => setTimeout(paintTrack, 80));
  $('fpPrev')?.addEventListener('click', () => setTimeout(() => { lastTrackKey=''; paintTrack(); }, 180));
  $('fpNext')?.addEventListener('click', () => setTimeout(() => { lastTrackKey=''; paintTrack(); }, 180));
  $('fpFav')?.addEventListener('click', () => $('fpFav').classList.toggle('is-favorite'));
  $('fpQueueItems')?.addEventListener('click', () => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paintTrack(); });
  setInterval(paintTrack, 350);
})();
