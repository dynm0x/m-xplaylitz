'use strict';
const $ = id => document.getElementById(id);
const DB_NAME = 'm0xplaylitz-library';
const DB_VERSION = 1;
let db;
let tracks = [];
let currentIndex = -1;
let queue = [];
let recent = [];
let playlists = {};
let activeDeck = 0;
let audioCtx = null;
let gains = [];
let eqFilters = [];
let lyricLines = [];
let activeLyricIndex = -1;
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
function makeId() { return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`; }
function fmt(seconds) { return Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}` : '0:00'; }
function titleFrom(name) { return name.replace(/\.[^.]+$/, '').replace(/[_]/g, ' '); }
function esc(value) { return String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function savePlaylists() { localStorage.setItem('m0xplaylitz-playlists', JSON.stringify(playlists)); }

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
function thumb(track, small = false) {
  const url = getArtworkURL(track);
  return `<div class="track-thumb${small ? ' tiny-thumb' : ''}">${url ? `<img src="${url}" alt="Album artwork" loading="lazy">` : '♫'}</div>`;
}

function updateMediaSession(track = tracks[currentIndex]) {
  if (!('mediaSession' in navigator) || !track) return;
  try {
    const artwork = getArtworkURL(track);
    const metadata = {
      title: track.title || titleFrom(track.name || 'Unknown track'),
      artist: track.artist || 'Local file',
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
    stop: () => { audios[activeDeck].pause(); setMediaPlaybackState('paused'); $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶'; $('npPlay').textContent = '▶'; },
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
    audios.forEach((audio, index) => {
      const source = audioCtx.createMediaElementSource(audio);
      const low = audioCtx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 180;
      const mid = audioCtx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.8;
      const high = audioCtx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 5000;
      const gain = audioCtx.createGain();
      source.connect(low).connect(mid).connect(high).connect(gain).connect(audioCtx.destination);
      gain.gain.value = index === activeDeck ? 1 : 0;
      gains[index] = gain; eqFilters[index] = [low, mid, high];
      low.gain.value = Number(localStorage.getItem('m0xplaylitz-eq-bass') || 0);
      mid.gain.value = Number(localStorage.getItem('m0xplaylitz-eq-mid') || 0);
      high.gain.value = Number(localStorage.getItem('m0xplaylitz-eq-treble') || 0);
    });
  }
  if (audioCtx.state === 'suspended') await audioCtx.resume();
}

async function loadLibrary() {
  db = await openDB();
  tracks = await dbGetAll();
  render();
  // Re-scan older imported MP3s that were saved before artwork support worked.
  scanMissingArtwork();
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
async function addFiles(fileList, fromMusicFolder = false) {
  let selectedFiles = [...fileList];
  if (fromMusicFolder) {
    const roots = [...new Set(selectedFiles.map(file => (file.webkitRelativePath || '').split('/')[0]).filter(Boolean))];
    if (!roots.length || roots.some(root => root.toLowerCase() !== 'music')) {
      alert('Please choose the folder named Music on your device. The app only imports audio from that folder.');
      $('folderPicker').value = '';
      return;
    }
    selectedFiles = selectedFiles.filter(file => (file.webkitRelativePath || '').split('/').length > 1);
  }
  const files = selectedFiles.filter(file => file.type.startsWith('audio/') || supported.test(file.name));
  if (!files.length) return;
  for (const file of files) {
    const existing = tracks.find(t => t.name === file.name && t.size === file.size);
    const cover = existing?.artwork || await extractId3Artwork(file);
    if (existing) {
      existing.blob = file;
      existing.artwork = cover || existing.artwork || null;
      existing.lastModified = file.lastModified || existing.lastModified;
      await dbPut(existing);
    } else {
      await dbPut({ id: makeId(), name: file.name, title: titleFrom(file.name), artist: 'Local file', size: file.size, lastModified: file.lastModified || 0, blob: file, artwork: cover, added: Date.now() });
    }
  }
  tracks = await dbGetAll();
  $('sectionTitle').textContent = 'Your tracks';
  render();
  $('filePicker').value = '';
  $('folderPicker').value = '';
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

function render() {
  if (!$('searchInput')) return;
  const query = $('searchInput').value.toLowerCase();
  let list = tracks.filter(t => `${t.title} ${t.artist} ${t.name}`.toLowerCase().includes(query));
  if (view === 'recent') list = list.filter(t => recent.includes(t.id));
  if (view === 'playlists') {
    if (!selectedPlaylist) {
      $('trackCount').textContent = `${Object.keys(playlists).length} PLAYLISTS`;
      $('trackList').innerHTML = Object.keys(playlists).length ? Object.entries(playlists).map(([name, ids]) => `<div class="track-row playlist-row">${thumb((tracks.find(t => ids.includes(t.id)) || null))}<div class="track-info"><strong>${esc(name)}</strong><span>${ids.length} tracks</span></div><button class="text-btn" data-playlist-all="${esc(name)}">▶ Play</button><button class="text-btn" data-openlist="${esc(name)}">Open</button><button class="text-btn" data-renamelist="${esc(name)}">Rename</button><button class="text-btn" data-dellist="${esc(name)}">✕</button></div>`).join('') : '<div class="empty-state"><div class="empty-icon">▤</div><h3>No playlists yet</h3><p>Create a playlist, then add tracks using the playlist icon beside each song.</p><button class="primary-btn" id="emptyCreatePlaylist">＋ Create playlist</button></div>';
    } else {
      list = tracks.filter(t => (playlists[selectedPlaylist] || []).includes(t.id));
      $('trackCount').textContent = `${list.length} TRACKS`;
      $('trackList').innerHTML = `<div class="playlist-tools"><button class="text-btn" id="backLists">← All playlists</button><button class="text-btn" id="playSelectedPlaylist">▶ Play all</button></div>` + list.map(t => {
        const index = tracks.findIndex(x => x.id === t.id);
        return `<div class="track-row">${thumb(t)}<div class="track-info"><strong>${esc(t.title)}</strong><span>${esc(t.artist || 'Local file')}</span></div><button data-play="${index}">▶</button><button data-removepl="${index}">−</button></div>`;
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
  $('trackList').innerHTML = list.length ? list.map(track => {
    const index = tracks.findIndex(item => item.id === track.id);
    return `<div class="track-row ${index === currentIndex ? 'playing' : ''}">${thumb(track)}<div class="track-info"><strong>${esc(track.title)}</strong><span>${esc(track.artist || 'Local file')}</span></div><span class="track-duration">${track.duration ? fmt(track.duration) : '—:—'}</span><div class="row-actions"><button data-play="${index}" title="Play">▶</button><button data-queue="${index}" title="Add to queue">＋</button><button data-playlist="${index}" title="Add to playlist">▤</button></div></div>`;
  }).join('') : `<div class="empty-state"><div class="empty-icon">♫</div><h3>${tracks.length ? 'No matches found' : 'Your music starts here'}</h3><p>${tracks.length ? 'Try another search.' : 'Add music files from your device.'}</p><button class="primary-btn" id="emptyAddBtn">Choose music</button></div>`;
  document.querySelectorAll('[data-play]').forEach(button => button.onclick = () => playTrack(Number(button.dataset.play)));
  document.querySelectorAll('[data-queue]').forEach(button => button.onclick = () => { queue.push(Number(button.dataset.queue)); renderQueue(); });
  document.querySelectorAll('[data-playlist]').forEach(button => button.onclick = () => {
    const name = prompt('Add to which playlist? Enter a new or existing playlist name:');
    if (!name) return;
    playlists[name] = playlists[name] || [];
    const trackId = tracks[Number(button.dataset.playlist)].id;
    if (!playlists[name].includes(trackId)) playlists[name].push(trackId);
    savePlaylists();
  });
  const emptyAdd = $('emptyAddBtn');
  if (emptyAdd) emptyAdd.onclick = () => $('filePicker').click();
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
  const url = getArtworkURL(track);
  $('addCoverBtn').hidden = false;
  $('addCoverBtn').textContent = url ? 'Change cover art' : '＋ Add cover art';
  $('nowTitle').textContent = track.title;
  $('nowArtist').textContent = track.artist || 'Local file';
  $('miniTitle').textContent = track.title;
  $('miniArtist').textContent = track.artist || 'Local file';
  $('npTitle').textContent = track.title; $('npArtist').textContent = track.artist || 'Local file';
  $('npArt').innerHTML = url ? `<img src="${url}" alt="Album artwork">` : '<span>♫</span>';
  $('npBackdrop').style.backgroundImage = url ? `linear-gradient(180deg,rgba(13,20,25,.48),rgba(13,20,25,.94)),url("${url}")` : 'radial-gradient(circle at 50% 20%,#376b69,#111b25 72%)';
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
    audios[newDeck].src = URL.createObjectURL(track.blob);
    audios[newDeck].currentTime = 0;
    gains[newDeck].gain.cancelScheduledValues(audioCtx.currentTime);
    gains[newDeck].gain.setValueAtTime(1, audioCtx.currentTime);
    gains[oldDeck].gain.cancelScheduledValues(audioCtx.currentTime);
    gains[oldDeck].gain.setValueAtTime(0, audioCtx.currentTime);
    await audios[newDeck].play();
    audios[oldDeck].pause();
    activeDeck = newDeck;
    currentIndex = index;
    if (!recent.includes(track.id)) recent.unshift(track.id);
    recent = recent.slice(0, 40);
    audios[newDeck].onloadedmetadata = async () => {
      if (Number.isFinite(audios[newDeck].duration)) {
        track.duration = audios[newDeck].duration;
        try { await dbPut(track); } catch (e) { console.warn(e); }
        render();
      }
    };
    updateNow();
    $('playBtn').textContent = 'Ⅱ';
    $('miniPlay').textContent = 'Ⅱ'; $('npPlay').textContent = 'Ⅱ';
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
      $('playBtn').textContent = 'Ⅱ'; $('miniPlay').textContent = 'Ⅱ'; $('npPlay').textContent = 'Ⅱ'; setMediaPlaybackState('playing'); scheduleFade();
    }).catch(error => console.warn('Resume failed:', error));
  } else {
    audio.pause();
    $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶'; $('npPlay').textContent = '▶'; setMediaPlaybackState('paused');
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
    audios[newDeck].src = URL.createObjectURL(nextTrack.blob);
    audios[newDeck].currentTime = 0;
    gains[newDeck].gain.cancelScheduledValues(audioCtx.currentTime);
    gains[newDeck].gain.setValueAtTime(0, audioCtx.currentTime);
    await audios[newDeck].play();
    isFading = true;
    const now = audioCtx.currentTime;
    gains[oldDeck].gain.cancelScheduledValues(now);
    gains[newDeck].gain.cancelScheduledValues(now);
    gains[oldDeck].gain.setValueAtTime(1, now);
    gains[newDeck].gain.setValueAtTime(0, now);
    gains[oldDeck].gain.linearRampToValueAtTime(0, now + seconds);
    gains[newDeck].gain.linearRampToValueAtTime(1, now + seconds);
    activeDeck = newDeck;
    currentIndex = nextIndex;
    if (!recent.includes(nextTrack.id)) recent.unshift(nextTrack.id);
    updateNow();
    render();
    $('playBtn').textContent = 'Ⅱ'; $('miniPlay').textContent = 'Ⅱ'; $('npPlay').textContent = 'Ⅱ'; setMediaPlaybackState('playing');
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

function openNowPlaying() {
  $('nowPlayingOverlay').classList.add('open'); $('nowPlayingOverlay').setAttribute('aria-hidden','false');
  document.body.classList.add('player-open');
}
function closeNowPlaying() {
  $('nowPlayingOverlay').classList.remove('open'); $('nowPlayingOverlay').setAttribute('aria-hidden','true');
  document.body.classList.remove('player-open');
}
function parseLrc(text) {
  const lines=[];
  for (const raw of text.split(/\r?\n/)) {
    const tags=[...raw.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
    const lyric=raw.replace(/\[[^\]]+\]/g,'').trim();
    for (const t of tags) { const frac=(t[3]||'0').padEnd(3,'0').slice(0,3); lines.push({time:Number(t[1])*60+Number(t[2])+Number(frac)/1000,text:lyric}); }
  }
  return lines.sort((a,b)=>a.time-b.time);
}
function updateSyncedLyrics(time) {
  if (!lyricLines.length) return;
  let found=-1;
  for(let i=0;i<lyricLines.length;i++){if(lyricLines[i].time<=time)found=i;else break;}
  if(found===activeLyricIndex)return;
  activeLyricIndex=found;
  const start=Math.max(0,found-2), end=Math.min(lyricLines.length,found+4);
  $('npLyrics').innerHTML=lyricLines.slice(start,end).map((line,i)=>`<p class="lyric-line ${start+i===found?'current':''}">${esc(line.text||'♪')}</p>`).join('');
}
function setEqualizer(band,value) {
  const idx={bass:0,mid:1,treble:2}[band], amount=Number(value)||0;
  eqFilters.forEach(filters=>{if(filters[idx])filters[idx].gain.value=amount;});
  $(`eq${band[0].toUpperCase()+band.slice(1)}Val`).textContent=`${amount>0?'+':''}${amount} dB`;
  localStorage.setItem(`m0xplaylitz-eq-${band}`,String(amount));
}

function renderQueue() {
  $('queueList').innerHTML = queue.length ? queue.slice(0, 10).map(index => {
    const track = tracks[index];
    return track ? `<div class="queue-item">${thumb(track, true)}<div class="track-info"><strong>${esc(track.title)}</strong><span>${esc(track.artist || 'Local file')}</span></div></div>` : '';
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
    $('npSeek').value = progress * 1000; $('npElapsed').textContent = fmt(audio.currentTime); $('npTotal').textContent = fmt(audio.duration);
    updateSyncedLyrics(audio.currentTime);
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
$('browseBtn').onclick = () => $('folderPicker').click();
$('filePicker').onchange = event => addFiles(event.target.files);
$('folderPicker').onchange = event => addFiles(event.target.files, true);
$('searchInput').oninput = render;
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
$('themeBtn').onclick = () => document.body.classList.toggle('dark');
$('openLibrary').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
document.querySelectorAll('.tab').forEach(button => button.onclick = () => {
  view = button.dataset.view;
  document.querySelectorAll('.tab').forEach(tab => tab.classList.toggle('active', tab === button));
  selectedPlaylist = null;
  $('sectionTitle').textContent = view === 'recent' ? 'Recently played' : view === 'playlists' ? 'Playlists' : 'Your tracks';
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
    $('playBtn').textContent = '▶'; $('miniPlay').textContent = '▶'; $('npPlay').textContent = '▶';
    status.textContent = 'Sleep timer finished · playback paused';
    $('sleepSelect').value = '0';
    sleepTimerId = null; sleepDeadline = 0;
  }, mins * 60000);
}

$('expandPlayerBtn').onclick = openNowPlaying;
$('closePlayerBtn').onclick = closeNowPlaying;
$('npLyricsBtn').onclick = () => $('lyricsPicker').click();
$('lyricsPicker').onchange = async event => {
  const file=event.target.files?.[0]; if(!file)return;
  lyricLines=parseLrc(await file.text()); activeLyricIndex=-1;
  $('npLyrics').innerHTML=lyricLines.length?'<p class="lyrics-empty">Lyrics loaded · start playback</p>':'<p class="lyrics-empty">No timestamped lines found in this LRC file</p>';
  updateSyncedLyrics(audios[activeDeck].currentTime||0); event.target.value='';
};
$('npPrev').onclick=previous; $('npNext').onclick=next; $('npPlay').onclick=togglePlay;
$('npSeek').oninput=event=>{const a=audios[activeDeck];if(a.duration)a.currentTime=(Number(event.target.value)/1000)*a.duration;};
for(const band of ['bass','mid','treble']){const el=$(`eq${band[0].toUpperCase()+band.slice(1)}`);const saved=Number(localStorage.getItem(`m0xplaylitz-eq-${band}`)||0);el.value=saved;el.oninput=e=>setEqualizer(band,e.target.value);setEqualizer(band,saved);}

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
