/* m0xplaylitz v2.3.2 — sleep timer (end of song / custom), playback restore, other music apps. Loads last. */
(() => {
const LS = localStorage, $q = s => document.querySelector(s);
const cap = window.Capacitor, plug = () => cap && cap.Plugins && cap.Plugins.MusicScanner;
let toastT; const toast = m => { let t = $q('.toast21'); if (!t) { t = document.createElement('div'); t.className = 'toast21'; document.body.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); };

/* ---------- Sleep timer: End of current song + Custom minutes ---------- */
let endOfSong = false;
const sel = $('sleepSelect'), status = $('sleepStatus');
sel.addEventListener('change', () => {                       // runs after app.js's own handler, which already cleared any old timer
  const v = sel.value; endOfSong = false;
  if (v === 'end') { endOfSong = true; status.textContent = 'Playback stops when this song ends'; return; }
  if (v === 'custom') {
    const m = Math.round(Number(prompt('Sleep timer — minutes (1 to 600):', '45')));
    if (m >= 1 && m <= 600) {
      let o = [...sel.options].find(x => x.dataset.custom);
      if (!o) { o = document.createElement('option'); o.dataset.custom = '1'; sel.insertBefore(o, sel.querySelector('[value=custom]')); }
      o.value = String(m); o.textContent = `${m} min (custom)`; sel.value = String(m); setSleepTimer(m);
    } else { sel.value = '0'; setSleepTimer(0); }
  }
});
const _bc = beginCrossfade;                                   // no crossfade into the next song when we are about to stop
beginCrossfade = async function () { if (endOfSong) return; return _bc.apply(this, arguments); };
audios.forEach(a => a.addEventListener('timeupdate', () => {
  if (!endOfSong || a !== audios[activeDeck] || !isFinite(a.duration)) return;
  if (a.duration - a.currentTime <= 0.35) {
    endOfSong = false; a.pause(); $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶'; setMediaPlaybackState('paused');
    status.textContent = 'Sleep timer finished · playback paused'; sel.value = '0';
  }
}));

/* ---------- Playback restore: last song, position and queue come back after a restart (paused) ---------- */
const KEY = 'm0xplaylitz-last';
function saveLast() {
  const t = tracks[currentIndex], a = audios[activeDeck]; if (!t || !a || !a.src) return;
  try { LS.setItem(KEY, JSON.stringify({ id: t.id, pos: Math.floor(a.currentTime || 0), q: queue.map(i => tracks[i] && tracks[i].id).filter(Boolean).slice(0, 200) })); } catch { }
}
setInterval(() => { if (M0X.audio.playing) saveLast(); }, 5000);
audios.forEach(a => a.addEventListener('pause', saveLast));
document.addEventListener('visibilitychange', () => { if (document.hidden) saveLast(); });
window.addEventListener('pagehide', saveLast);
let restored = false;
async function restoreLast() {
  if (restored || !tracks.length || currentIndex >= 0) return; restored = true;
  let s; try { s = JSON.parse(LS.getItem(KEY)); } catch { s = null; } if (!s) return;
  const i = tracks.findIndex(t => t.id === s.id); if (i < 0) return;
  try {
    const deck = activeDeck, a = audios[deck];
    await setDeckSource(deck, tracks[i]);
    const seek = () => { try { a.currentTime = s.pos || 0; } catch { } };
    a.readyState >= 1 ? seek() : a.addEventListener('loadedmetadata', seek, { once: true });
    currentIndex = i; queue = (s.q || []).map(id => tracks.findIndex(t => t.id === id)).filter(x => x >= 0);
    updateNow(); renderQueue(); render();
    const d = tracks[i].duration; if (d) $('miniProgress').style.width = ((s.pos || 0) / d * 100) + '%';
  } catch (e) { console.warn('restore skipped:', e); restored = true; }
}
{ const _r = render; render = function () { _r(); if (!restored && tracks.length) setTimeout(restoreLast, 0); }; }

/* ---------- Other music apps (hybrid): Spotify, Apple Music, YouTube Music ---------- */
const APPS = [['Spotify', 'com.spotify.music', 'https://open.spotify.com/'], ['Apple Music', 'com.apple.android.music', 'https://music.apple.com/'], ['YouTube Music', 'com.google.android.apps.youtube.music', 'https://music.youtube.com/']];
const st = $q('#settings21'), more = st && st.querySelector('.set21:last-child, .set21');
if (st) {
  const card = document.createElement('div'); card.className = 'glass set21'; card.style.padding = '20px';
  card.innerHTML = `<p class="eyebrow" style="margin:0">OTHER MUSIC APPS</p>${APPS.map(([n]) => `<button data-app="${n}">Open ${n}<small>Your offline library stays here</small></button>`).join('')}<p>Opens the app if it is installed, otherwise its Play Store page.</p>`;
  st.insertBefore(card, st.querySelector('#folder21') || more);
  card.addEventListener('click', async e => {
    const b = e.target.closest('[data-app]'); if (!b) return; const [n, pkg, url] = APPS.find(a => a[0] === b.dataset.app);
    const p = plug();
    if (p && p.openApp) { try { await p.openApp({ package: pkg, url }); } catch (er) { toast(`Couldn't open ${n}`); } }
    else window.open(url, '_blank', 'noopener');
  });
}

/* build info */
{ const v = $q('#ver21'); if (v) v.textContent = v.textContent.replace(/v2\.\d+\.\d+/, 'v2.3.2'); }
})();
