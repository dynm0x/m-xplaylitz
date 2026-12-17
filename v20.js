/* m0xplaylitz v2.0 — clean song names, ID3 title/artist, album-art glow, scan status. Loads after v19.js. */
(() => {
const $q = s => document.querySelector(s), LS = localStorage;
const UNKNOWN = /^(unknown artist|local file|<unknown>)?$/i;

/* ---------- 1. The cleaner ---------- */
/* Known songs whose filenames are messy. Add your own: [text the title contains, title, artist] */
const FIXES = [
  ['something just like', 'Something Just Like This', 'The Chainsmokers & Coldplay'],
  ['2002', '2002', 'Anne-Marie'],
  ['sit still', 'Sit Still, Look Pretty', 'Daya'],
  ['this girl', 'This Girl', 'Kungs']
];
const JUNK = /\s*[\(\[]\s*(official\s*)?(music\s*)?(video|audio|lyrics?|lyric video|visuali[sz]er|hd|hq|4k|remaster(ed)?|explicit)[^\)\]]*[\)\]]/gi;
function cleanSong(fileName, realArtist = '') {
  let clean = String(fileName || '')
    .replace(/\.(mp3|m4a|aac|wav|flac|ogg|oga|opus|weba)$/i, '')
    .replace(/SpotiDown(\.App)?\s*-\s*/gi, '')
    .replace(/_/g, ' ')
    .replace(JUNK, '')
    .replace(/\s{2,}/g, ' ').trim();
  let title = clean, artist = UNKNOWN.test(realArtist || '') ? 'Unknown artist' : realArtist;
  const m = clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);       // "Artist - Title"
  if (m) { if (UNKNOWN.test(realArtist || '') || artist === 'Unknown artist') artist = m[1].trim(); title = m[2].trim(); }
  const low = title.toLowerCase();
  for (const [needle, t, a] of FIXES) if (low === needle || low.includes(needle) && needle.length > 4) { title = t; artist = a; break; }
  if (low === '2002') { title = '2002'; artist = 'Anne-Marie'; }
  return { title, artist };
}
window.cleanSong = cleanSong;

/* ---------- 2. ID3 tags (title / artist / album) straight from the MP3, no library, works offline ---------- */
function decode(bytes, enc) {
  try {
    const label = enc === 1 ? 'utf-16' : enc === 2 ? 'utf-16be' : enc === 3 ? 'utf-8' : 'iso-8859-1';
    return new TextDecoder(label).decode(bytes).replace(/\0+/g, '').replace(/^\uFEFF/, '').trim();
  } catch { return ''; }
}
async function readId3(file) {
  try {
    const buf = await file.slice(0, 600000).arrayBuffer(), b = new Uint8Array(buf);
    if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return null;
    const v = b[3]; if (![2, 3, 4].includes(v)) return null;
    const size = ((b[6] & 127) << 21) | ((b[7] & 127) << 14) | ((b[8] & 127) << 7) | (b[9] & 127);
    const end = Math.min(b.length, 10 + size), idLen = v === 2 ? 3 : 4, hLen = v === 2 ? 6 : 10;
    const want = v === 2 ? { TT2: 'title', TP1: 'artist', TAL: 'album' } : { TIT2: 'title', TPE1: 'artist', TALB: 'album' };
    const out = {}; let pos = 10;
    while (pos + hLen < end) {
      const id = String.fromCharCode(...b.slice(pos, pos + idLen)); if (!/^[A-Z0-9]+$/.test(id)) break;
      const fs = v === 2 ? (b[pos + 3] << 16) | (b[pos + 4] << 8) | b[pos + 5]
        : v === 4 ? ((b[pos + 4] & 127) << 21) | ((b[pos + 5] & 127) << 14) | ((b[pos + 6] & 127) << 7) | (b[pos + 7] & 127)
        : b[pos + 4] * 16777216 + (b[pos + 5] << 16) + (b[pos + 6] << 8) + b[pos + 7];
      if (fs <= 0 || pos + hLen + fs > end) break;
      if (want[id]) { const body = b.slice(pos + hLen, pos + hLen + fs); const t = decode(body.slice(1), body[0]); if (t) out[want[id]] = t; }
      pos += hLen + fs;
    }
    return out;
  } catch { return null; }
}

/* ---------- 3. Fix titles/artists for every track, once ---------- */
let busy = false;
async function fixTracks() {
  if (busy || typeof tracks === 'undefined' || !tracks.length) return;
  const todo = tracks.filter(t => !t.meta20); if (!todo.length) return;
  busy = true; let changed = false;
  try {
    for (const t of todo) {
      const raw = t.name || t.title || '';
      const tag = t.blob && /\.mp3$/i.test(raw) ? await readId3(t.blob) : null;
      const guess = cleanSong(raw, tag?.artist || t.artist);
      const needsArtist = UNKNOWN.test(t.artist || '');
      const messy = /spotidown|_/i.test(t.title || '') || t.title === (typeof titleFrom === 'function' ? titleFrom(raw) : '');
      const title = tag?.title || (messy ? guess.title : t.title);
      const artist = tag?.artist || (needsArtist ? guess.artist : t.artist);
      if (title !== t.title || artist !== t.artist || (tag?.album && !t.album)) { t.title = title; t.artist = artist; if (tag?.album && !t.album) t.album = tag.album; changed = true; }
      t.meta20 = 1; await dbPut(t);
    }
  } catch (e) { console.warn('v2.0 tag clean-up skipped:', e); }
  busy = false;
  if (changed) { render(); if (currentIndex >= 0) updateNow(); }
}
const _render = render;
render = function () { _render(); setTimeout(fixTracks, 0); };
fixTracks();

/* ---------- 4. Scan status ---------- */
const note = document.createElement('p'); note.className = 'scan20 subtle'; note.id = 'scan20';
const showScan = () => { const s = LS.getItem('m0xplaylitz-lastscan'); note.textContent = s ? 'Last scan: ' + s : 'No folder scanned yet'; };
const sheetCard = document.getElementById('l19list') && document.getElementById('l19list').closest('.sheet-card');
if (sheetCard) { const lbl = [...sheetCard.querySelectorAll('.tool-label')].pop(); sheetCard.insertBefore(note, lbl || null); }
showScan();
const _addFiles = addFiles;
addFiles = async function (list, ...rest) {
  const files = [...list].filter(f => f.type.startsWith('audio/') || supported.test(f.name));
  const folder = (files[0] && files[0].webkitRelativePath || '').split('/')[0];
  await _addFiles(list, ...rest);
  if (files.length > 1 || folder) { LS.setItem('m0xplaylitz-lastscan', `${tracks.length} songs${folder ? ' · ' + folder : ''} · ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`); showScan(); }
};

/* ---------- 5. Album-art glow behind the big cover ---------- */
function glow(id) {
  const el = document.getElementById(id); if (!el || !el.parentNode) return;
  const wrap = document.createElement('div'); wrap.className = 'art20';
  const g = document.createElement('div'); g.className = 'glow20';
  el.parentNode.insertBefore(wrap, el); wrap.append(g, el);
  const sync = () => { const img = el.querySelector('img'); g.style.setProperty('--art20', img ? `url("${img.src}")` : 'none'); };
  new MutationObserver(sync).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] }); sync();
}
glow('npArt'); glow('coverWrap');
})();
