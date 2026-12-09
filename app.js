'use strict';
const $ = id => document.getElementById(id);
const DB_NAME = 'm0xplaylitz-library';
const DB_VERSION = 1;
let db;
let tracks = [];
let currentIndex = -1;
let queue = [];
let recent = [];
try { recent = JSON.parse(localStorage.getItem('m0xplaylitz-recent') || '[]') || []; } catch { recent = []; }
let favorites = new Set();
try { favorites = new Set(JSON.parse(localStorage.getItem('m0xplaylitz-favorites') || '[]')); } catch { favorites = new Set(); }
let visibleRows = 20;
let sortMode = localStorage.getItem('m0xplaylitz-sort') || 'library';
const cap = window.Capacitor;
const isNativeApp = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
const deckUrls = [null, null];
let playlists = {};
let activeDeck = 0;
let audioCtx = null;
let gains = [];
let crossfadeTimer = null;
let isFading = false;
let crossfadeEnabled = localStorage.getItem('m0xplaylitz-crossfade') === 'true';
let shuffle = false;
let repeat = false;
let view = 'all';
let selectedPlaylist = null;
const artworkURLs = new WeakMap();
const audios = [$('audioA'), $('audioB')];
const supported = /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus|weba)$/i;

try { playlists = JSON.parse(localStorage.getItem('m0xplaylitz-playlists') || '{}') || {}; } catch { playlists = {}; }

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('tracks')) d.createObjectStore('tracks', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function dbPut(track) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    tx.objectStore('tracks').put(track);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
function dbGetAll() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readonly');
    const req = tx.objectStore('tracks').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
function dbDelete(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    tx.objectStore('tracks').delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
}
function makeId() { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`; }
function fmt(seconds) { return Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '0:00'; }
function titleFrom(name) { return name.replace(/\.[^.]+$/, '').replace(/[_]/g, ' '); }
function esc(value) { return String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function savePlaylists() { localStorage.setItem('m0xplaylitz-playlists', JSON.stringify(playlists)); }

const thumbURLs = new WeakMap();
/* ---- v2.3.0 engine helpers: cached search keys, id->index map, artwork URL release, row hooks ---- */
function searchKey(t) { const sig = `${t.title}|${t.artist}|${t.name}`; if (t._ks !== sig) { t._ks = sig; t._k = sig.toLowerCase(); } return t._k; }
function trackIndexMap() { const m = new Map(); for (let i = 0; i < tracks.length; i++) m.set(tracks[i].id, i); return m; }
const rowHooks = [];                          // functions(root) run after rows are bound (v21/v215 register here)
let lastList = null, renderedRows = 0;
function releaseArt(track) {                  // free object URLs of a track's artwork/thumbnail (memory)
  if (!track) return;
  [['artwork', artworkURLs], ['thumb', thumbURLs]].forEach(([k, m]) => { const b = track[k]; if (b instanceof Blob && m && m.has(b)) { URL.revokeObjectURL(m.get(b)); m.delete(b); } });
}
function getArtworkURL(track) {
  const art = track && track.artwork;
  if (!art) return '';
  if (typeof art === 'string') return art;
  if (art instanceof Blob) {
    if (!artworkURLs.has(art)) artworkURLs.set(art, URL.createObjectURL(art));
    return artworkURLs.get(art);
  }
  return '';
}
function getThumbURL(track) {
  const th = track && track.thumb;
  if (th instanceof Blob) { if (!thumbURLs.has(th)) thumbURLs.set(th, URL.createObjectURL(th)); return thumbURLs.get(th); }
  return getArtworkURL(track);
}
function thumb(track, small = false) {
  const url = getThumbURL(track);
  return `<div class="track-thumb${small ? ' tiny-thumb' : ''}">${url ? `<img src="${url}" alt="" width="52" height="52" loading="lazy" decoding="async">` : '♫'}</div>`;
}

function updateMediaSession(track = tracks[currentIndex]) {
  if (!('mediaSession' in navigator) || !track) return;
  try {
    const artwork = getArtworkURL(track);
    const metadata = {
      title: track.title || titleFrom(track.name || 'Unknown track'),
      artist: track.artist || 'Unknown artist',
      album: track.album || 'm0xplaylitz library'
    };
    if (artwork && 'MediaMetadata' in window) {
      metadata.artwork = [
        { src: artwork, sizes: '96x96' }, { src: artwork, sizes: '128x128' },
        { src: artwork, sizes: '192x192' }, { src: artwork, sizes: '256x256' },
        { src: artwork, sizes: '384x384' }, { src: artwork, sizes: '512x512' }
      ];
    }
    if ('MediaMetadata' in window) navigator.mediaSession.metadata = new MediaMetadata(metadata);
    updateMediaPosition();
  } catch (error) { console.warn('Media Session metadata unavailable:', error); }
}
function setMediaPlaybackState(state) {
  if (!('mediaSession' in navigator)) return;
  try { navigator.mediaSession.playbackState = state; } catch (_) {}
}
function updateMediaPosition() {
  if (!('mediaSession' in navigator) || typeof navigator.mediaSession.setPositionState !== 'function') return;
  const audio = audios[activeDeck];
  if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate || 1, position: Math.min(audio.currentTime || 0, audio.duration) });
  } catch (_) {}
}
function setupMediaSession() {
  if (!('mediaSession' in navigator)) return;
  const handlers = {
    play: () => {
      const audio = audios[activeDeck];
      if (!audio.src && tracks.length) playTrack(currentIndex >= 0 ? currentIndex : 0);
      else if (audio.paused) togglePlay();
    },
    pause: () => { if (!audios[activeDeck].paused) togglePlay(); },
    stop: () => { audios[activeDeck].pause(); setMediaPlaybackState('paused'); $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶'; },
    previoustrack: () => previous(), nexttrack: () => next(),
    seekbackward: details => { const a = audios[activeDeck]; a.currentTime = Math.max(0, a.currentTime - (details.seekOffset || 10)); updateMediaPosition(); },
    seekforward: details => { const a = audios[activeDeck]; a.currentTime = Math.min(a.duration || Infinity, a.currentTime + (details.seekOffset || 10)); updateMediaPosition(); },
    seekto: details => { if (Number.isFinite(details.seekTime)) { audios[activeDeck].currentTime = details.seekTime; updateMediaPosition(); } }
  };
  for (const [action, handler] of Object.entries(handlers)) {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch (_) {}
  }
}

// Read APIC (ID3v2.3/v2.4) and PIC (ID3v2.2) embedded MP3 artwork.
async function extractId3Artwork(fileOrBlob) {
  try {
    const blob = fileOrBlob;
    if (!blob || blob.size < 16) return null;
    const buffer = await blob.slice(0, Math.min(blob.size, 24 * 1024 * 1024)).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (String.fromCharCode(...bytes.slice(0, 3)) !== 'ID3') return null;
    const version = bytes[3];
    if (![2, 3, 4].includes(version)) return null;
    const tagSize = ((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f);
    const end = Math.min(bytes.length, 10 + tagSize);
    let pos = 10;
    // Skip an optional ID3 extended header before reading frames.
    if (bytes[5] & 0x40) {
      if (version === 3 && pos + 4 <= end) {
        const extSize = (bytes[pos] * 0x1000000) + (bytes[pos + 1] << 16) + (bytes[pos + 2] << 8) + bytes[pos + 3];
        pos += 4 + extSize;
      } else if (version === 4 && pos + 4 <= end) {
        const extSize = ((bytes[pos] & 0x7f) << 21) | ((bytes[pos + 1] & 0x7f) << 14) | ((bytes[pos + 2] & 0x7f) << 7) | (bytes[pos + 3] & 0x7f);
        pos += extSize;
      }
    }
    while (pos < end) {
      const headerSize = version === 2 ? 6 : 10;
      if (pos + headerSize > end) break;
      const frameId = String.fromCharCode(...bytes.slice(pos, pos + (version === 2 ? 3 : 4)));
      if (!frameId.trim() || frameId.charCodeAt(0) === 0) break;
      let frameSize;
      if (version === 2) {
        frameSize = (bytes[pos + 3] << 16) | (bytes[pos + 4] << 8) | bytes[pos + 5];
      } else if (version === 4) {
        frameSize = ((bytes[pos + 4] & 0x7f) << 21) | ((bytes[pos + 5] & 0x7f) << 14) | ((bytes[pos + 6] & 0x7f) << 7) | (bytes[pos + 7] & 0x7f);
      } else {
        frameSize = (bytes[pos + 4] * 0x1000000) + (bytes[pos + 5] << 16) + (bytes[pos + 6] << 8) + bytes[pos + 7];
      }
      const bodyStart = pos + headerSize;
      const bodyEnd = bodyStart + frameSize;
      if (!Number.isFinite(frameSize) || frameSize <= 0 || bodyEnd > end) break;
      if ((version === 2 && frameId === 'PIC') || (version !== 2 && frameId === 'APIC')) {
        let i = bodyStart;
        const encoding = bytes[i++];
        let mime = 'image/jpeg';
        if (version === 2) {
          const fmt = String.fromCharCode(...bytes.slice(i, i + 3));
          i += 3;
          mime = fmt === 'PNG' ? 'image/png' : 'image/jpeg';
        } else {
          const mimeStart = i;
          while (i < bodyEnd && bytes[i] !== 0) i++;
          const mimeText = new TextDecoder('ascii').decode(bytes.slice(mimeStart, i));
          if (mimeText && mimeText.startsWith('image/')) mime = mimeText;
          i++;
        }
        i++; // picture type
        if (encoding === 1 || encoding === 2) {
          while (i + 1 < bodyEnd && !(bytes[i] === 0 && bytes[i + 1] === 0)) i += 2;
          i += 2;
        } else {
          while (i < bodyEnd && bytes[i] !== 0) i++;
          i++;
        }
        if (i < bodyEnd) {
          const imageData = buffer.slice(i, bodyEnd);
          if (imageData.byteLength > 100) return new Blob([imageData], { type: mime });
        }
      }
      pos = bodyEnd;
    }
  } catch (error) {
    console.warn('Album art extraction failed:', error);
  }
  return null;
}

async function initAudio() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('Web Audio is not supported in this browser.');
    audioCtx = new AudioContextClass();
    const eqInput = buildEq();
    audios.forEach((audio, index) => {
      const source = audioCtx.createMediaElementSource(audio);
      const gain = audioCtx.createGain();
      source.connect(gain).connect(eqInput);
      gain.gain.value = index === activeDeck ? 1 : 0;
      gains[index] = gain;
    });
  }
  if (audioCtx.state === 'suspended') await audioCtx.resume();
}

async function loadLibrary() {
  db = await openDB();
  tracks = (await dbGetAll()).sort((a, b) => (a.added || 0) - (b.added || 0));
  render();
  // Re-scan older imported MP3s that were saved before artwork support worked.
  scanMissingArtwork();
  // After the first successful scan, look for new songs in the Music folder on every launch.
  if (isNativeApp && localStorage.getItem('m0xplaylitz-autoscan') === '1') scanDeviceMusic({ silent: true });
}
async function scanMissingArtwork() {
  let changed = false;
  for (const track of tracks) {
    if (!track.artwork && track.blob && /\.mp3$/i.test(track.name || '')) {
      const cover = await extractId3Artwork(track.blob);
      if (cover) { track.artwork = cover; await dbPut(track); changed = true; }
    }
  }
  if (changed) {
    if (currentIndex >= 0) updateNow();
    render();
  }
}
async function writeTrackBatch(batch) {
  if (!batch.length) return;
  await new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const store = tx.objectStore('tracks');
    for (const track of batch) store.put(track);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Import was cancelled'));
  });
}

async function extractImportedArtwork(pending) {
  // Artwork is deliberately processed after the library appears, not during import.
  for (let i = 0; i < pending.length; i++) {
    const track = pending[i];
    if (!track || track.artwork || !track.blob || !/\.mp3$/i.test(track.name || '')) continue;
    try {
      const cover = await extractId3Artwork(track.blob);
      if (cover) { track.artwork = cover; await dbPut(track); }
    } catch (error) { console.warn('Artwork extraction skipped:', error); }
    if (i % 4 === 3) await new Promise(resolve => (window.requestIdleCallback ? requestIdleCallback(resolve, { timeout: 250 }) : setTimeout(resolve, 30)));
  }
  if (pending.some(track => track && track.artwork)) render();
}

async function addFiles(fileList, fromMusicFolder = false) {
  let selectedFiles = [...fileList];
  if (fromMusicFolder) selectedFiles = selectedFiles.filter(file => (file.webkitRelativePath || '').split('/').length > 1);
  const files = selectedFiles.filter(file => !/\.m3u8?$/i.test(file.name) && ((file.type || '').startsWith('audio/') || supported.test(file.name)));
  if (!files.length) return;

  const existingByKey = new Map(tracks.map(track => [`${track.name}|${track.size}`, track]));
  const artworkPending = [];
  const batch = [];
  const flushEvery = 100;
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const key = `${file.name}|${file.size}`;
    const existing = existingByKey.get(key);
    if (existing) {
      existing.blob = file;
      existing.lastModified = file.lastModified || existing.lastModified;
      batch.push(existing);
      if (!existing.artwork) artworkPending.push(existing);
    } else {
      const created = { id: makeId(), name: file.name, title: titleFrom(file.name), artist: 'Unknown artist', size: file.size, lastModified: file.lastModified || 0, blob: file, artwork: null, added: Date.now() + i };
      existingByKey.set(key, created);
      batch.push(created);
      artworkPending.push(created);
    }
    if (batch.length >= flushEvery) { await writeTrackBatch(batch.splice(0)); await new Promise(resolve => setTimeout(resolve, 0)); }
  }
  await writeTrackBatch(batch);
  tracks = (await dbGetAll()).sort((a, b) => (a.added || 0) - (b.added || 0));
  $('sectionTitle').textContent = 'Library';
  render();
  $('filePicker').value = '';
  $('folderPicker').value = '';
  // Do not hold up playback or scrolling while ID3 artwork is extracted.
  setTimeout(() => extractImportedArtwork(artworkPending), 80);
}

function createPlaylist() {
  const name = prompt('Name your playlist:');
  if (!name || !name.trim()) return;
  const clean = name.trim();
  if (playlists[clean]) { alert('A playlist with that name already exists.'); return; }
  playlists[clean] = []; savePlaylists();
  view = 'playlists'; selectedPlaylist = null;
  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab.dataset.view === 'playlists'));
  $('sectionTitle').textContent = 'Playlists'; render();
}
function playPlaylist(name) {
  const ids = playlists[name] || [];
  const indexes = ids.map(id => tracks.findIndex(track => track.id === id)).filter(index => index >= 0);
  if (!indexes.length) { alert('This playlist is empty. Add songs using the playlist icon beside a track.'); return; }
  queue = indexes.slice(1); renderQueue(); playTrack(indexes[0]);
}

function trackRow(track, index) {
  return `<div class="track-row ${index === currentIndex ? 'playing' : ''}">${thumb(track)}<div class="track-info"><strong>${esc(track.title)}</strong><span>${esc(track.artist || 'Unknown artist')}</span></div><span class="track-duration">${track.duration ? fmt(track.duration) : '—:—'}</span><div class="row-actions"><button data-play="${index}" title="Play">▶</button><button data-queue="${index}" title="Add to queue">＋</button><button data-playlist="${index}" title="Add to playlist">▤</button><button data-fav="${index}" class="fav ${favorites.has(track.id) ? 'on' : ''}" title="${favorites.has(track.id) ? 'Remove from favorites' : 'Add to favorites'}">${favorites.has(track.id) ? '♥' : '♡'}</button><button data-del="${index}" title="Remove from library">✕</button></div></div>`;
}

function bindRows(root) {
  root.querySelectorAll('[data-play]').forEach(button => button.onclick = () => playTrack(Number(button.dataset.play)));
  root.querySelectorAll('[data-queue]').forEach(button => button.onclick = () => { queue.push(Number(button.dataset.queue)); renderQueue(); });
  root.querySelectorAll('[data-playlist]').forEach(button => button.onclick = () => {
    const name = prompt('Add to which playlist? Enter a new or existing playlist name:');
    if (!name) return;
    playlists[name] = playlists[name] || [];
    const trackId = tracks[Number(button.dataset.playlist)].id;
    if (!playlists[name].includes(trackId)) playlists[name].push(trackId);
    savePlaylists();
  });
  root.querySelectorAll('[data-fav]').forEach(button => button.onclick = () => toggleFavorite(tracks[Number(button.dataset.fav)]?.id));
  root.querySelectorAll('[data-del]').forEach(button => button.onclick = () => removeTrack(Number(button.dataset.del)));
  rowHooks.forEach(hook => hook(root));
}

function appendMoreRows() {                      // add the next 20 rows without rebuilding the list
  const more = $('more21'); if (!more || !lastList) return;
  const from = renderedRows, to = Math.min(lastList.length, from + 20);
  if (from >= to) { more.remove(); return; }
  const idx = trackIndexMap(), tmp = document.createElement('div');
  tmp.innerHTML = lastList.slice(from, to).map(t => trackRow(t, idx.get(t.id))).join('');
  bindRows(tmp); renderedRows = to; visibleRows = to;
  more.before(...tmp.children);
  if (to >= lastList.length) more.remove();
}

function render() {
  if (!$('searchInput')) return;
  const query = $('searchInput').value.toLowerCase();
  let list = query ? tracks.filter(t => searchKey(t).includes(query)) : tracks.slice();
  $('sortSelect').hidden = !(view === 'all' || view === 'favorites');
  if (view === 'recent') list = recent.map(id => list.find(t => t.id === id)).filter(Boolean);
  else if (view === 'favorites') list = list.filter(t => favorites.has(t.id));
  if (view === 'all' || view === 'favorites') list = sortTracks(list);
  if (view === 'playlists') {
    if (!selectedPlaylist) {
      $('trackCount').textContent = `${Object.keys(playlists).length} PLAYLISTS`;
      $('trackList').innerHTML = Object.keys(playlists).length ? Object.entries(playlists).map(([name, ids]) => `<div class="track-row playlist-row">${thumb((tracks.find(t => ids.includes(t.id)) || null))}<div class="track-info"><strong>${esc(name)}</strong><span>${ids.length} tracks</span></div><button class="text-btn" data-playlist-all="${esc(name)}">▶ Play</button><button class="text-btn" data-openlist="${esc(name)}">Open</button><button class="text-btn" data-renamelist="${esc(name)}">Rename</button><button class="text-btn" data-dellist="${esc(name)}">✕</button></div>`).join('') : '<div class="empty-state"><div class="empty-icon">▤</div><h3>No playlists yet</h3><p>Create a playlist, then add tracks using the playlist icon beside each song.</p><button class="primary-btn" id="emptyCreatePlaylist">＋ Create playlist</button></div>';
    } else {
      list = tracks.filter(t => (playlists[selectedPlaylist] || []).includes(t.id));
      $('trackCount').textContent = `${list.length} TRACKS`;
      $('trackList').innerHTML = `<div class="playlist-tools"><button class="text-btn" id="backLists">← All playlists</button><button class="text-btn" id="playSelectedPlaylist">▶ Play all</button></div>` + list.map(t => {
        const index = tracks.findIndex(x => x.id === t.id);
        return `<div class="track-row">${thumb(t)}<div class="track-info"><strong>${esc(t.title)}</strong><span>${esc(t.artist || 'Unknown artist')}</span></div><button data-play="${index}">▶</button><button data-removepl="${index}">−</button></div>`;
      }).join('');
    }
    document.querySelectorAll('[data-openlist]').forEach(button => button.onclick = () => { selectedPlaylist = button.dataset.openlist; render(); });
    document.querySelectorAll('[data-playlist-all]').forEach(button => button.onclick = () => playPlaylist(button.dataset.playlistAll));
    document.querySelectorAll('[data-renamelist]').forEach(button => button.onclick = () => {
      const oldName = button.dataset.renamelist; const newName = prompt('Rename playlist:', oldName);
      if (newName && newName.trim() && newName.trim() !== oldName && !playlists[newName.trim()]) { playlists[newName.trim()] = playlists[oldName]; delete playlists[oldName]; savePlaylists(); render(); }
    });
    document.querySelectorAll('[data-dellist]').forEach(button => button.onclick = () => { if (confirm(`Delete playlist “${button.dataset.dellist}”?`)) { delete playlists[button.dataset.dellist]; savePlaylists(); render(); } });
    const emptyCreate = $('emptyCreatePlaylist'); if (emptyCreate) emptyCreate.onclick = createPlaylist;
    document.querySelectorAll('[data-play]').forEach(button => button.onclick = () => playTrack(Number(button.dataset.play)));
    document.querySelectorAll('[data-removepl]').forEach(button => button.onclick = () => { playlists[selectedPlaylist] = playlists[selectedPlaylist].filter(id => id !== tracks[Number(button.dataset.removepl)].id); savePlaylists(); render(); });
    const back = $('backLists');
    if (back) back.onclick = () => { selectedPlaylist = null; render(); };
    const playSelected = $('playSelectedPlaylist'); if (playSelected) playSelected.onclick = () => playPlaylist(selectedPlaylist);
    return;
  }
  $('trackCount').textContent = `${list.length} TRACK${list.length === 1 ? '' : 'S'}`;
  const idx = trackIndexMap();
  lastList = list; renderedRows = Math.min(list.length, visibleRows);
  $('trackList').innerHTML = list.length ? list.slice(0, visibleRows).map(track => trackRow(track, idx.get(track.id))).join('') + (list.length > visibleRows ? '<div id="more21"></div>' : '') : `<div class="empty-state"><div class="empty-icon">♫</div><h3>${emptyTitle(query)}</h3><p>${emptyText(query)}</p><button class="primary-btn" id="emptyAddBtn">Choose music</button></div>`;
  bindRows(document);
  const emptyAdd = $('emptyAddBtn');
  if (emptyAdd) {
    if (isNativeApp) emptyAdd.textContent = 'Find my music';
    emptyAdd.onclick = () => (isNativeApp ? scanDeviceMusic() : $('filePicker').click());
  }
  renderQueue();
}

function setCrossfade(enabled) {
  crossfadeEnabled = !!enabled;
  const button = $('crossfadeToggle');
  button.setAttribute('aria-pressed', String(crossfadeEnabled));
  button.setAttribute('aria-checked', String(crossfadeEnabled));
  button.classList.toggle('is-on', crossfadeEnabled);
  button.title = crossfadeEnabled ? 'Crossfade is on' : 'Crossfade is off';
  localStorage.setItem('m0xplaylitz-crossfade', String(crossfadeEnabled));
  clearTimeout(crossfadeTimer);
  crossfadeTimer = null;
  if (crossfadeEnabled) scheduleFade();
}

function updateNow() {
  const track = tracks[currentIndex];
  if (!track) return;
  const url = getArtworkURL(track) || getThumbURL(track);
  $('addCoverBtn').hidden = false;
  refreshFavButton();
  $('addCoverBtn').textContent = url ? 'Change cover art' : '＋ Add cover art';
  $('nowTitle').textContent = track.title;
  $('nowArtist').textContent = track.artist || 'Unknown artist';
  $('miniTitle').textContent = track.title;
  $('miniArtist').textContent = track.artist || 'Unknown artist';
  $('coverWrap').innerHTML = url ? `<img src="${url}" alt="${esc(track.title)} album artwork">` : '<div class="cover-placeholder">♫</div>';
  $('miniCover').innerHTML = url ? `<img src="${url}" alt="Album artwork">` : '♫';
  updateMediaSession(track);
}

async function playTrack(index) {
  if (index < 0 || index >= tracks.length) return;
  try {
    await initAudio();
    clearTimeout(crossfadeTimer);
    crossfadeTimer = null;
    isFading = false;
    const track = tracks[index];
    const oldDeck = activeDeck;
    const newDeck = 1 - activeDeck;
    audios[newDeck].pause();
    await setDeckSource(newDeck, track);
    audios[newDeck].currentTime = 0;
    gains[newDeck].gain.cancelScheduledValues(audioCtx.currentTime);
    gains[newDeck].gain.setValueAtTime(1, audioCtx.currentTime);
    gains[oldDeck].gain.cancelScheduledValues(audioCtx.currentTime);
    gains[oldDeck].gain.setValueAtTime(0, audioCtx.currentTime);
    await audios[newDeck].play();
    audios[oldDeck].pause();
    activeDeck = newDeck;
    currentIndex = index;
    pushRecent(track.id);
    audios[newDeck].onloadedmetadata = async () => {
      if (Number.isFinite(audios[newDeck].duration)) {
        track.duration = audios[newDeck].duration;
        try { await dbPut(track); } catch (e) { console.warn(e); }
        render();
      }
    };
    updateNow();
    $('playBtn').textContent = 'Ⅱ';
    $('miniPlay').textContent = 'Ⅱ';
    setMediaPlaybackState('playing');
    render();
    scheduleFade();
  } catch (error) {
    console.error('Playback could not start:', error);
    alert(`Couldn't play this file: ${error.message || error}`);
  }
}

function togglePlay() {
  const audio = audios[activeDeck];
  if (!audio.src) { if (tracks.length) playTrack(0); return; }
  if (audio.paused) {
    initAudio().then(() => audio.play()).then(() => {
      $('playBtn').textContent = 'Ⅱ'; $('miniPlay').textContent = 'Ⅱ'; setMediaPlaybackState('playing'); scheduleFade();
    }).catch(error => console.warn('Resume failed:', error));
  } else {
    audio.pause();
    $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶'; setMediaPlaybackState('paused');
    clearTimeout(crossfadeTimer); crossfadeTimer = null;
  }
}
function getNextIndex() {
  if (queue.length) return queue.shift();
  if (!tracks.length) return -1;
  if (shuffle && tracks.length > 1) {
    let index = currentIndex;
    while (index === currentIndex) index = Math.floor(Math.random() * tracks.length);
    return index;
  }
  return (currentIndex + 1) % tracks.length;
}
function next() {
  if (!tracks.length) return;
  const index = getNextIndex();
  if (index === currentIndex && tracks.length === 1) { audios[activeDeck].currentTime = 0; audios[activeDeck].play(); return; }
  playTrack(index);
}
function previous() {
  const audio = audios[activeDeck];
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  playTrack(Math.max(0, currentIndex - 1));
}
function scheduleFade() {
  clearTimeout(crossfadeTimer);
  crossfadeTimer = null;
  if (!crossfadeEnabled || isFading || currentIndex < 0 || tracks.length < 2) return;
  const audio = audios[activeDeck];
  const fadeSeconds = Number($('fadeRange').value) || 4;
  if (!audio || audio.paused || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
  const remaining = audio.duration - audio.currentTime;
  if (remaining <= fadeSeconds + 0.15) {
    crossfadeTimer = setTimeout(() => beginCrossfade(fadeSeconds), 0);
  } else {
    crossfadeTimer = setTimeout(scheduleFade, Math.max(250, (remaining - fadeSeconds) * 1000));
  }
}
async function beginCrossfade(seconds) {
  if (!crossfadeEnabled || isFading || tracks.length < 2 || currentIndex < 0) return;
  const oldDeck = activeDeck;
  let nextIndex = getNextIndex();
  if (nextIndex === currentIndex && tracks.length > 1) nextIndex = shuffle ? (currentIndex + 1) % tracks.length : (currentIndex + 1) % tracks.length;
  if (nextIndex < 0 || nextIndex === currentIndex) return;
  const newDeck = 1 - oldDeck;
  const nextTrack = tracks[nextIndex];
  try {
    await initAudio();
    audios[newDeck].pause();
    await setDeckSource(newDeck, nextTrack);
    audios[newDeck].currentTime = 0;
    gains[newDeck].gain.cancelScheduledValues(audioCtx.currentTime);
    gains[newDeck].gain.setValueAtTime(0, audioCtx.currentTime);
    await audios[newDeck].play();
    isFading = true;
    const now = audioCtx.currentTime;
    gains[oldDeck].gain.cancelScheduledValues(now);
    gains[newDeck].gain.cancelScheduledValues(now);
    // equal-power curves: constant loudness through the blend (no dip in the middle)
    const steps = 96, outCurve = new Float32Array(steps), inCurve = new Float32Array(steps);
    for (let i = 0; i < steps; i++) { const x = i / (steps - 1) * Math.PI / 2; outCurve[i] = Math.cos(x); inCurve[i] = Math.sin(x); }
    gains[oldDeck].gain.setValueCurveAtTime(outCurve, now, seconds);
    gains[newDeck].gain.setValueCurveAtTime(inCurve, now, seconds);
    console.log('[crossfade] fading', seconds + 's', 'deck', oldDeck, '->', newDeck);
    activeDeck = newDeck;
    currentIndex = nextIndex;
    pushRecent(nextTrack.id);
    updateNow();
    render();
    $('playBtn').textContent = 'Ⅱ'; $('miniPlay').textContent = 'Ⅱ'; setMediaPlaybackState('playing');
    setTimeout(() => {
      audios[oldDeck].pause();
      audios[oldDeck].currentTime = 0;
      isFading = false;
      scheduleFade();
    }, seconds * 1000 + 100);
  } catch (error) {
    console.error('Crossfade could not start:', error);
    isFading = false;
    // Keep the current song playing; normal end-of-track handling remains available.
  }
}

function renderQueue() {
  $('queueList').innerHTML = queue.length ? queue.slice(0, 10).map(index => {
    const track = tracks[index];
    return track ? `<div class="queue-item">${thumb(track, true)}<div class="track-info"><strong>${esc(track.title)}</strong><span>${esc(track.artist || 'Unknown artist')}</span></div></div>` : '';
  }).join('') : '<p class="subtle small">Your queue is empty.</p>';
}

// Audio element event handlers.
audios.forEach((audio, index) => {
  audio.addEventListener('timeupdate', () => {
    if (index !== activeDeck) return;
    const progress = audio.duration ? audio.currentTime / audio.duration : 0;
    $('seekBar').value = progress * 1000;
    $('currentTime').textContent = fmt(audio.currentTime);
    $('duration').textContent = fmt(audio.duration);
    $('miniElapsed').textContent = fmt(audio.currentTime);
    $('miniDuration').textContent = fmt(audio.duration);
    $('miniProgress').style.width = `${progress * 100}%`;
    if (Math.floor(audio.currentTime) % 5 === 0) updateMediaPosition();
  });
  audio.addEventListener('loadedmetadata', () => {
    if (index === activeDeck) { scheduleFade(); updateMediaPosition(); }
  });
  audio.addEventListener('ended', () => {
    if (index !== activeDeck || isFading) return;
    setMediaPlaybackState('paused');
    if (repeat) { audio.currentTime = 0; audio.play(); }
    else if (!crossfadeEnabled) next();
    else if (tracks.length > 1) next();
  });
});

$('addMusicBtn').onclick = () => $('filePicker').click();
$('browseBtn').onclick = () => (isNativeApp ? scanDeviceMusic() : $('folderPicker').click());
if (isNativeApp) $('browseBtn').innerHTML = 'Find my music <span>↗</span>';
$('filePicker').onchange = event => addFiles(event.target.files);
$('folderPicker').onchange = event => addFiles(event.target.files, true);
let searchFrame = 0;
$('searchInput').oninput = () => { cancelAnimationFrame(searchFrame); searchFrame = requestAnimationFrame(() => { visibleRows = 20; render(); }); };
$('playBtn').onclick = $('miniPlay').onclick = togglePlay;
$('nextBtn').onclick = $('miniNext').onclick = next;
$('prevBtn').onclick = $('miniPrev').onclick = previous;
$('shuffleBtn').onclick = () => { shuffle = !shuffle; $('shuffleBtn').classList.toggle('active', shuffle); };
$('repeatBtn').onclick = () => { repeat = !repeat; $('repeatBtn').classList.toggle('active', repeat); };
$('seekBar').oninput = event => { const audio = audios[activeDeck]; if (audio.duration) { audio.currentTime = (Number(event.target.value) / 1000) * audio.duration; scheduleFade(); } };
$('volumeBar').oninput = event => { const volume = Number(event.target.value); audios.forEach(audio => audio.volume = volume); $('volumeValue').textContent = `${Math.round(volume * 100)}%`; };
$('crossfadeToggle').onclick = () => setCrossfade(!crossfadeEnabled);
$('fadeRange').oninput = event => { $('fadeValue').textContent = `${event.target.value} seconds`; if (crossfadeEnabled) scheduleFade(); };
$('addCoverBtn').onclick = () => $('coverPicker').click();
$('coverPicker').onchange = async event => {
  const file = event.target.files && event.target.files[0];
  const track = tracks[currentIndex];
  if (!file || !track) return;
  if (!file.type.startsWith('image/')) { alert('Choose a JPG, PNG, or WebP image.'); return; }
  track.artwork = file;
  await dbPut(track);
  updateNow(); render(); event.target.value = '';
};
$('clearQueueBtn').onclick = () => { queue = []; renderQueue(); };
$('createPlaylistBtn').onclick = createPlaylist;
$('themeBtn').onclick = () => {
  const dark = document.body.classList.toggle('dark');
  localStorage.setItem('m0xplaylitz-theme', dark ? 'dark' : 'light');
};
if (localStorage.getItem('m0xplaylitz-theme') === 'dark') document.body.classList.add('dark');
$('openLibrary').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
document.querySelectorAll('.tab').forEach(button => button.onclick = () => {
  view = button.dataset.view;
  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab === button));
  selectedPlaylist = null;
  $('sectionTitle').textContent = view === 'recent' ? 'Recently played' : view === 'favorites' ? 'Favorites' : view === 'playlists' ? 'Playlists' : 'Your tracks';
  render();
  $('createPlaylistBtn').hidden = view !== 'playlists';
  $('sectionTitle').onclick = null; $('sectionTitle').style.cursor = '';
});
$('createPlaylistBtn').hidden = true;

// v1.5 playback tools: speed and a cancellable sleep timer.
let sleepTimerId = null;
let sleepDeadline = 0;
function applyPlaybackRate(rate) {
  const value = Math.max(0.5, Math.min(2, Number(rate) || 1));
  audios.forEach(audio => { audio.playbackRate = value; });
  localStorage.setItem('m0xplaylitz-playback-rate', String(value));
}
function setSleepTimer(minutes) {
  clearTimeout(sleepTimerId);
  sleepTimerId = null;
  sleepDeadline = 0;
  const status = $('sleepStatus');
  const mins = Number(minutes) || 0;
  if (!mins) { status.textContent = 'Stops playback when time is up'; return; }
  sleepDeadline = Date.now() + mins * 60000;
  status.textContent = `Playback stops in ${mins} minutes`;
  sleepTimerId = setTimeout(() => {
    audios.forEach(audio => audio.pause());
    setMediaPlaybackState('paused');
    $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶';
    status.textContent = 'Sleep timer finished · playback paused';
    $('sleepSelect').value = '0';
    sleepTimerId = null; sleepDeadline = 0;
  }, mins * 60000);
}


// ===== v1.6.1: locate the Music folder automatically (Android app) =====

async function trackSrc(track) {
  if (track.blob) return URL.createObjectURL(track.blob);
  if (!track.uri || !cap) throw new Error('This song is no longer available. Try “Find my music” again.');
  // Pass Android content:// and SAF document URIs to Capacitor unchanged.
  // Double-encoding %2F / %3A breaks the document ID and makes fetch() fail.
  const addr = cap.convertFileSrc(track.uri);
  const response = await fetch(addr);
  if (!response.ok) throw new Error('This song could not be opened. It may have been moved or deleted.');
  const data = await response.blob();
  const blob = new Blob([data], { type: track.mime || data.type || 'audio/mpeg' });
  if (!track.artwork && /\.mp3$/i.test(track.name || '')) {
    extractId3Artwork(blob).then(cover => {
      if (!cover) return;
      track.artwork = cover;
      dbPut(track).catch(() => {});
      if (tracks[currentIndex] === track) updateNow();
      render();
    });
  }
  return URL.createObjectURL(blob);
}
async function setDeckSource(deck, track) {
  const url = await trackSrc(track);
  if (deckUrls[deck]) URL.revokeObjectURL(deckUrls[deck]);
  deckUrls[deck] = url;
  audios[deck].src = url;
}

async function addNativeTracks(list, prune = true) {
  const seen = new Set();
  const byMediaId = new Map(tracks.filter(t => t.msId != null).map(t => [String(t.msId), t]));
  const writes = [];
  for (const item of list) {
    if (!item || item.id == null || !item.uri) continue;
    seen.add(item.id);
    const name = item.name || `track-${item.id}`;
    const existing = byMediaId.get(String(item.id));
    const fields = { uri: item.uri, mime: item.mime || '', name, title: item.title || titleFrom(name), artist: item.artist || 'Unknown artist', album: item.album || '', duration: item.duration || 0, size: item.size || 0, folder: String(item.folder || '').replace(/\/+$/, '') };
    if (existing) {
      if (existing.edited) { delete fields.title; delete fields.artist; delete fields.album; }
      Object.assign(existing, fields);
      writes.push(existing);
    } else {
      const created = { id: makeId(), msId: item.id, lastModified: 0, blob: null, artwork: null, added: (item.added || 0) * 1000 || Date.now(), ...fields };
      writes.push(created);
      byMediaId.set(String(item.id), created);
    }
  }
  // One IndexedDB transaction avoids hundreds of serial commits on large libraries.
  if (writes.length) await new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', 'readwrite');
    const store = tx.objectStore('tracks');
    for (const track of writes) store.put(track);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Library update was cancelled'));
  });
  // Drop songs that came from an earlier scan but are gone from the device now.
  const playingId = tracks[currentIndex]?.id;
  if (prune) for (let i = tracks.length - 1; i >= 0; i--) {
    const t = tracks[i];
    if (t.msId != null && !seen.has(t.msId) && t.id !== playingId) await removeTrackAt(i);
  }
  tracks = (await dbGetAll()).sort((a, b) => (a.added || 0) - (b.added || 0));
  currentIndex = playingId ? tracks.findIndex(t => t.id === playingId) : -1;
  queue = [];
  $('sectionTitle').textContent = 'Library';
  render();
}

let scanning = false;
async function scanDeviceMusic({ silent = false } = {}) {
  const plugin = cap && cap.Plugins && cap.Plugins.MusicScanner;
  if (!plugin) { if (!silent) alert('Automatic music search is only available in the Android app. Use “Add music” instead.'); return false; }
  if (scanning) return false;
  scanning = true;
  const button = $('browseBtn');
  const label = button.innerHTML;
  if (!silent) button.textContent = 'Searching…';
  try {
    let result = await plugin.scan({ all: false });
    let list = (result && result.tracks) || [];
    if (!list.length && !silent && confirm('No songs were found in your Music folder. Search all audio on this device instead?')) {
      result = await plugin.scan({ all: true });
      list = (result && result.tracks) || [];
    }
    if (!list.length) {
      if (!silent) alert('No music found. Copy songs into the Music folder on your phone, then tap Find my music again.');
      return false;
    }
    await addNativeTracks(list);
    localStorage.setItem('m0xplaylitz-autoscan', '1');
    return true;
  } catch (error) {
    console.warn('Music scan failed:', error);
    if (!silent) alert(`Couldn't read your music: ${(error && error.message) || error}`);
    return false;
  } finally {
    scanning = false;
    button.innerHTML = label;
  }
}

// ===== v1.6: favorites, sorting, library removal, equalizer, shortcuts =====
function pushRecent(id) {
  recent = [id, ...recent.filter(x => x !== id)].slice(0, 40);
  localStorage.setItem('m0xplaylitz-recent', JSON.stringify(recent));
}
function saveFavorites() { localStorage.setItem('m0xplaylitz-favorites', JSON.stringify([...favorites])); }
function refreshFavButton() {
  const track = tracks[currentIndex];
  const button = $('nowFavBtn');
  if (!track || !button) return;
  const on = favorites.has(track.id);
  button.hidden = false;
  button.textContent = on ? '♥ Favorited' : '♡ Favorite';
  button.classList.toggle('on', on);
}
function toggleFavorite(id) {
  if (!id) return;
  if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
  saveFavorites();
  refreshFavButton();
  render();
}
function sortTracks(list) {
  const copy = [...list];
  const text = (a, b, key) => String(a[key] || '').localeCompare(String(b[key] || ''), undefined, { sensitivity: 'base', numeric: true });
  if (sortMode === 'newest') copy.sort((a, b) => (b.added || 0) - (a.added || 0));
  else if (sortMode === 'title') copy.sort((a, b) => text(a, b, 'title'));
  else if (sortMode === 'artist') copy.sort((a, b) => text(a, b, 'artist') || text(a, b, 'title'));
  else if (sortMode === 'longest') copy.sort((a, b) => (b.duration || 0) - (a.duration || 0));
  return copy;
}
function emptyTitle(query) {
  if (!tracks.length) return 'Your music starts here';
  if (!query && view === 'favorites') return 'No favorites yet';
  if (!query && view === 'recent') return 'Nothing played yet';
  return 'No matches found';
}
function emptyText(query) {
  if (!tracks.length) return 'Add music files from your device.';
  if (!query && view === 'favorites') return 'Tap the heart beside a track to save it here.';
  if (!query && view === 'recent') return 'Songs you play will show up here.';
  return 'Try another search.';
}

function resetNowPlaying() {
  audios.forEach(audio => { audio.pause(); audio.removeAttribute('src'); audio.load(); });
  clearTimeout(crossfadeTimer); crossfadeTimer = null; isFading = false;
  $('nowTitle').textContent = 'Nothing playing';
  $('nowArtist').textContent = 'Choose a song to begin';
  $('miniTitle').textContent = 'Nothing playing';
  $('miniArtist').textContent = 'Add music to start';
  $('coverWrap').innerHTML = '<div class="cover-placeholder">♫</div>';
  $('miniCover').textContent = '♫';
  $('addCoverBtn').hidden = true;
  $('nowFavBtn').hidden = true;
  $('seekBar').value = 0;
  ['currentTime', 'miniElapsed', 'duration', 'miniDuration'].forEach(id => { $(id).textContent = '0:00'; });
  $('miniProgress').style.width = '0%';
  $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶';
  setMediaPlaybackState('none');
}
async function removeTrack(index) {
  const track = tracks[index];
  if (!track) return;
  if (!confirm(`Remove “${track.title}” from your library? The original file on your device is not deleted.`)) return;
  await removeTrackAt(index, true);
}
async function removeTrackAt(index, interactive = false) {
  const track = tracks[index];
  if (!track) return;
  try { await dbDelete(track.id); } catch (error) { if (interactive) alert('Could not remove this track.'); console.warn(error); return; }
  const wasCurrent = index === currentIndex;
  tracks.splice(index, 1); releaseArt(track);
  queue = queue.filter(i => i !== index).map(i => (i > index ? i - 1 : i));
  if (wasCurrent) { currentIndex = -1; resetNowPlaying(); }
  else if (currentIndex > index) currentIndex -= 1;
  Object.keys(playlists).forEach(name => { playlists[name] = playlists[name].filter(id => id !== track.id); });
  savePlaylists();
  favorites.delete(track.id); saveFavorites();
  recent = recent.filter(id => id !== track.id);
  localStorage.setItem('m0xplaylitz-recent', JSON.stringify(recent));
  render();
}

// Equalizer: bass shelf, mid peak, treble shelf shared by both crossfade decks.
const EQ_BANDS = [
  { type: 'lowshelf', freq: 120 },
  { type: 'peaking', freq: 1000 },
  { type: 'highshelf', freq: 6000 }
];
const EQ_PRESETS = { flat: [0, 0, 0], bass: [8, 0, -1], vocal: [-2, 4, 2], treble: [-1, 0, 7] };
let eqNodes = [];
let eqMaster = null;
let eqValues = [0, 0, 0];
try {
  const saved = JSON.parse(localStorage.getItem('m0xplaylitz-eq'));
  if (Array.isArray(saved) && saved.length === 3) eqValues = saved.map(v => Math.max(-10, Math.min(10, Math.round(Number(v)) || 0)));
} catch { /* keep flat */ }
function buildEq() {
  eqNodes = EQ_BANDS.map(band => {
    const filter = audioCtx.createBiquadFilter();
    filter.type = band.type;
    filter.frequency.value = band.freq;
    if (band.type === 'peaking') filter.Q.value = 0.9;
    return filter;
  });
  eqMaster = audioCtx.createGain();
  eqNodes.forEach((node, i) => node.connect(eqNodes[i + 1] || eqMaster));
  eqMaster.connect(audioCtx.destination);
  applyEq();
  return eqNodes[0];
}
function applyEq() {
  if (!eqNodes.length) return;
  eqNodes.forEach((node, i) => { node.gain.value = eqValues[i]; });
  // Pull the overall level down a little when boosting so the output doesn't clip.
  eqMaster.gain.value = Math.pow(10, -(Math.max(0, ...eqValues) * 0.7) / 20);
}
function syncEqUI() {
  ['eqBass', 'eqMid', 'eqTreble'].forEach((id, i) => {
    $(id).value = eqValues[i];
    $(`${id}Val`).textContent = `${eqValues[i] > 0 ? '+' : ''}${eqValues[i]} dB`;
  });
  const match = Object.keys(EQ_PRESETS).find(key => EQ_PRESETS[key].every((v, i) => v === eqValues[i]));
  $('eqPreset').value = match || 'custom';
}
function saveEq() { localStorage.setItem('m0xplaylitz-eq', JSON.stringify(eqValues)); applyEq(); syncEqUI(); }
['eqBass', 'eqMid', 'eqTreble'].forEach((id, i) => {
  $(id).oninput = event => { eqValues[i] = Number(event.target.value); saveEq(); };
});
$('eqPreset').onchange = event => {
  const preset = EQ_PRESETS[event.target.value];
  if (preset) { eqValues = [...preset]; saveEq(); }
};
syncEqUI();

$('sortSelect').value = sortMode;
$('sortSelect').onchange = event => { sortMode = event.target.value; localStorage.setItem('m0xplaylitz-sort', sortMode); visibleRows = 20; render(); };
$('nowFavBtn').onclick = () => { const track = tracks[currentIndex]; if (track) toggleFavorite(track.id); };

// Keyboard shortcuts: Space play/pause, ←/→ seek 5s, N next, P previous, F favorite.
document.addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target.closest && event.target.closest('input, select, textarea, button, [contenteditable]')) return;
  const audio = audios[activeDeck];
  const key = event.key.toLowerCase();
  if (event.code === 'Space') { event.preventDefault(); togglePlay(); }
  else if (event.key === 'ArrowRight' && audio.duration) { audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); scheduleFade(); }
  else if (event.key === 'ArrowLeft' && audio.duration) { audio.currentTime = Math.max(0, audio.currentTime - 5); scheduleFade(); }
  else if (key === 'n') next();
  else if (key === 'p') previous();
  else if (key === 'f') { const track = tracks[currentIndex]; if (track) toggleFavorite(track.id); }
});
// After a mouse/touch click, drop button focus so Space controls playback instead of re-clicking.
document.addEventListener('click', event => {
  const button = event.target.closest && event.target.closest('button');
  if (button && event.detail > 0) button.blur();
});

setupMediaSession();
$('crossfadeToggle').setAttribute('aria-pressed', String(crossfadeEnabled));
$('crossfadeToggle').setAttribute('aria-checked', String(crossfadeEnabled));
$('crossfadeToggle').classList.toggle('is-on', crossfadeEnabled);
$('crossfadeToggle').title = crossfadeEnabled ? 'Crossfade is on' : 'Crossfade is off';
$('fadeValue').textContent = `${$('fadeRange').value} seconds`;
const savedRate = Number(localStorage.getItem('m0xplaylitz-playback-rate') || 1);
$('speedSelect').value = String(savedRate);
applyPlaybackRate(savedRate);
$('speedSelect').onchange = event => applyPlaybackRate(event.target.value);
$('sleepSelect').onchange = event => setSleepTimer(event.target.value);
loadLibrary().catch(error => {
  console.error(error);
  $('trackList').innerHTML = '<p class="subtle">Your browser could not open local storage. Try opening this app in Chrome.</p>';
});
