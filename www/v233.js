/* m0xplaylitz v2.3.4 — album art before play, instant tap feedback, smoother everything. Loads last. */
(() => {
const $q = s => document.querySelector(s), $a = s => [...document.querySelectorAll(s)];
const cap = window.Capacitor, plug = () => cap && cap.Plugins && cap.Plugins.MusicScanner;

/* ---------- Album art for every song, before it is ever played ---------- */
const b64ToBlob = (b64, type = 'image/jpeg') => { const bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); };
const needsArt = t => t && !t.artwork && !t.thumb && !t.artTried && t.uri && !t.blob;
let filling = false, redrawTimer = 0;
const redrawSoon = () => { clearTimeout(redrawTimer); redrawTimer = setTimeout(() => { render(); if (window.M21) M21.redraw(); }, 500); };
function nextBatch(n) {                       // visible songs first, then the rest of the library
  const out = [], seen = new Set(), add = t => { if (out.length < n && !seen.has(t.id) && needsArt(t)) { seen.add(t.id); out.push(t); } };
  if (typeof lastList !== 'undefined' && lastList) lastList.slice(0, renderedRows || 20).forEach(add);
  tracks.slice(0, 40).forEach(add);
  for (const t of tracks) { if (out.length >= n) break; add(t); }
  return out;
}
async function fillArt() {
  const p = plug(); if (filling || !p || !p.thumbnails) return; filling = true;
  try {
    for (;;) {
      const batch = nextBatch(8); if (!batch.length) break;
      let found = false;
      try {
        const r = await p.thumbnails({ uris: batch.map(t => t.uri), size: 200 });
        const byUri = new Map(((r && r.thumbs) || []).map(x => [x.uri, x.data]));
        for (const t of batch) {
          t.artTried = 1; const data = byUri.get(t.uri);
          if (data) { t.thumb = b64ToBlob(data); t.thumbFor = -1; found = true; try { await dbPut(t); } catch { } }
        }
      } catch { batch.forEach(t => t.artTried = 1); }
      if (found) redrawSoon();
      await new Promise(r => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 300 }) : setTimeout(r, 60)));
    }
  } finally { filling = false; }
}
{ const _r = render; render = function () { _r(); if (!filling && tracks.some(needsArt)) setTimeout(fillArt, 150); }; }
rowHooks.push(() => { if (!filling) setTimeout(fillArt, 100); });         // rows appended while scrolling

/* ---------- Instant feedback on tap: the mini player and the row react before the audio has loaded ---------- */
function preview(i) {
  const t = tracks[i]; if (!t) return;
  $('miniTitle').textContent = t.title; $('miniArtist').textContent = t.artist || 'Unknown artist';
  const u = getArtworkURL(t) || getThumbURL(t); $('miniCover').innerHTML = u ? `<img src="${u}" alt="">` : '♫';
  $a('.track-row.playing').forEach(r => r.classList.remove('playing'));
  const b = $q(`#trackList [data-play="${i}"]`); if (b) { const row = b.closest('.track-row'); if (row) row.classList.add('playing'); }
  document.body.classList.add('loading21');
}
{ const _pt = playTrack;
  playTrack = async function (i) {
    preview(i);
    try { return await _pt.apply(this, arguments); }
    finally { document.body.classList.remove('loading21'); if (currentIndex >= 0 && currentIndex !== i) updateNow(); }   // failed to start: show the real song again
  }; }

/* ---------- Scrolling must never wait for JavaScript: nothing here blocks touch events ---------- */
document.addEventListener('load', e => { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('ld'); }, true);
})();
