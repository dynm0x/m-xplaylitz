/* m0xplaylitz v2.1.5 — selective music folders, Local Files filter tabs, Android back handling, crossfade watchdog. Loads after v21.js. */
(() => {
const $q = s => document.querySelector(s), $a = s => [...document.querySelectorAll(s)], LS = localStorage;
const cap = window.Capacitor, plug = () => cap && cap.Plugins && cap.Plugins.MusicScanner;
const norm = p => String(p || '').replace(/^\/+|\/+$/g, '');
const label = p => { const s = norm(p).split('/').pop() || ''; return s === 'Download' ? 'Downloads' : (s || 'Music'); };
window.folderLabel21 = label;
let toastT; const toast = m => { let t = $q('.toast21'); if (!t) { t = document.createElement('div'); t.className = 'toast21'; document.body.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); };

/* ---------- Selected folder (saved) ---------- */
let sel = { name: 'All', path: '' };
try { const s = JSON.parse(LS.getItem('m0x_selected_folder')); if (s && s.path) sel = { name: s.name || label(s.path), path: norm(s.path) }; } catch { }
const inSel = t => !sel.path || norm(t.folder) === sel.path || norm(t.folder).startsWith(sel.path + '/');
window.folderFilter21 = inSel;

/* folder tree built from the tracks we know (a track in Music/Slp counts for Music and Music/Slp) */
let nativeDirs = null;                                              // raw [{path,count}] from Android, if asked
function nodes() {
  const m = new Map();
  if (nativeDirs) nativeDirs.forEach(d => { const f = norm(d.path); if (!f) return; const parts = f.split('/'); for (let i = 1; i <= parts.length; i++) { const p = parts.slice(0, i).join('/'); m.set(p, (m.get(p) || 0) + (d.count || 0)); } });
  else tracks.forEach(t => { const f = norm(t.folder); if (!f) return; const parts = f.split('/'); for (let i = 1; i <= parts.length; i++) { const p = parts.slice(0, i).join('/'); m.set(p, (m.get(p) || 0) + 1); } });
  return [...m].map(([path, count]) => ({ path, name: label(path), count })).sort((a, b) => (a.path.startsWith('Music') ? 0 : 1) - (b.path.startsWith('Music') ? 0 : 1) || a.path.localeCompare(b.path));
}
const saveSel = () => LS.setItem('m0x_selected_folder', JSON.stringify(sel));

/* ---------- Local Files filter tabs (inside the Shuffle + Play row) ---------- */
window.localTabs21 = () => `<div id="localFilterTabs" class="lf21"><button data-lf="" class="${sel.path ? '' : 'on'}">All • ${tracks.length}</button>${nodes().map(n => `<button data-lf="${esc(n.path)}" class="${sel.path === n.path ? 'on' : ''}">${esc(n.name)} • ${n.count}</button>`).join('')}</div>`;
window.selectLocalFilter21 = path => {
  sel = path ? { name: label(path), path: norm(path) } : { name: 'All', path: '' }; saveSel(); paintFolders();
  window.M21.redraw();
  const box = $q('#localFilterTabs'), on = box && box.querySelector('.on');
  if (box && on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.clientWidth) / 2;     // centre the active tab
};

/* ---------- Settings: Music Folder — Selective ---------- */
const st = $q('#settings21'), more = st.querySelector('.set21');
const card = document.createElement('div'); card.className = 'glass set21'; card.id = 'folder21'; card.style.padding = '20px';
card.innerHTML = `<p class="eyebrow" style="margin:0">MUSIC FOLDER — SELECTIVE</p>
<div class="fcur"><div><b>Current Folder</b><div id="selectedFolderLabel" style="font-size:13px;opacity:.65">Music / All</div></div><button class="go" id="findFolderBtn">Find Local Folder</button></div>
<div id="folderList"></div>
<button id="pickFolderBtn">Pick a folder…<small>Opens the Android folder picker inside Music</small></button>
<button id="scanAllBtn">Scan All Music<small>Finds every song on this phone, no folder needed</small></button>
<p>Pick a folder inside Music. Local Files then shows only that folder.</p>`;
st.insertBefore(card, more);
function paintFolders() {
  const l = $('selectedFolderLabel'); if (l) l.textContent = 'Music / ' + (sel.path ? label(sel.path) : 'All');
  const fl = $('folderList'); if (!fl) return;
  const rows = [{ path: '', name: 'All', count: tracks.length }, ...nodes()];
  fl.innerHTML = tracks.length ? rows.map(f => `<div class="frow ${sel.path === f.path ? 'sel' : ''}" data-p="${esc(f.path)}"><span style="display:flex;gap:10px;align-items:center"><span style="font-size:20px">📁</span><span><b>${esc(f.name)}</b><small>${esc(f.path || 'Music')} • ${f.count} songs</small></span></span><span class="ck">${sel.path === f.path ? '✓' : ''}</span></div>`).join('') : '<p style="opacity:.6">No songs yet. Tap “Find Local Folder” or “Scan All Music”.</p>';
}
window.onFoldersFound = json => { try { nativeDirs = JSON.parse(json); } catch { nativeDirs = null; } paintFolders(); };
window.scanMusicFolders = async () => {
  const p = plug();
  if (p && p.listFolders) { try { const r = await p.listFolders(); onFoldersFound(JSON.stringify((r && r.folders) || [])); if (!(r.folders || []).length) toast('No music folders found'); } catch (e) { alert(`Couldn't list folders: ${(e && e.message) || e}`); } }
  else { nativeDirs = null; paintFolders(); if (!tracks.some(t => t.folder)) toast('Add a folder first (Settings → Music folders)'); }
};
async function selectFolder(path) {
  path = norm(path);
  sel = path ? { name: label(path), path } : { name: 'All', path: '' }; saveSel();
  const p = plug();
  if (path && p && !tracks.some(t => inSel(t))) {                  // folder not in the library yet: add it without touching other folders
    try { const r = await p.scan({ folder: path }); await addNativeTracks((r && r.tracks) || [], false); } catch (e) { alert(`Couldn't read that folder: ${(e && e.message) || e}`); }
  }
  paintFolders(); window.M21.go('playlists'); window.M21.open('local', 'Local Files');
}
window.selectFolder = selectFolder;
card.addEventListener('click', async e => {
  const row = e.target.closest('.frow'); if (row) return selectFolder(row.dataset.p);
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'findFolderBtn') scanMusicFolders();
  if (b.id === 'scanAllBtn') {
    const p = plug(); if (!p) return $('folderPicker').click();
    const done = M0X.busy('Scanning your music…');
    try { const r = await p.scan({ all: true }); const l = (r && r.tracks) || []; if (!l.length) return alert('No music found on this phone.'); await addNativeTracks(l, true); nativeDirs = null; paintFolders(); toast(`${l.length} songs found`); } catch (er) { alert(`Couldn't read your music: ${(er && er.message) || er}`); } finally { done(); }
  }
  if (b.id === 'pickFolderBtn') pickNativeFolder();
});


/* The Android folder picker must START INSIDE Music: at the storage root "Use this folder" is greyed out ("Can't use this folder"). */
async function pickNativeFolder() {
  const p = plug(); if (!p || !p.pickFolder) return false; let done = () => {};
  if (!confirm('Choose a folder inside Music.\n\nTip: tap “Music”, then “Use this folder”.\nTo make a new one: Create new folder › moxplaylitz-music › Use this folder.\n\n(Android blocks the top-level storage and Download folders.)')) return true;
  try {
    done = M0X.busy('Reading your folder…');
    const r = await p.pickFolder(), path = norm(r && r.path);
    if (!path) return alert('That is the top-level storage folder, which Android doesn\'t allow.\n\nPick Music, or Create new folder › moxplaylitz-music, then “Use this folder”.'), true;
    let l = (r && r.tracks) || [];
    if (!l.length) { try { const res = await p.scan({ folder: path }); l = (res && res.tracks) || []; } catch { } }   // fallback: Android's media index
    if (!l.length) return alert(`No songs found in “${label(path)}”.\n\nCopy some mp3 files into that folder, then pick it again.`), true;
    await addNativeTracks(l, false); nativeDirs = null; toast(`${l.length} songs added from ${label(path)}`); if (r.playlists && r.playlists.length) importM3Us(r.playlists); await selectFolder(path);
  } catch (er) { if (!/No folder chosen/i.test(String((er && er.message) || er))) alert(`Couldn't use that folder: ${(er && er.message) || er}`); }
  finally { done(); }
  return true;
}
// every old "pick a folder" button ends in $('folderPicker').click(): in the Android app send it to the native picker instead
const _click = HTMLInputElement.prototype.click;
HTMLInputElement.prototype.click = function () { if (this.id === 'folderPicker' && plug() && plug().pickFolder) { pickNativeFolder(); return; } return _click.apply(this, arguments); };

/* ---------- Track rows: ▶ + ☰ ♡ ✕  (+ = add to playlist, ☰ = menu; no "already in playlist" popup) ---------- */
rowHooks.push(root => {
  root.querySelectorAll('[data-queue]').forEach(b => { b.title = 'Add to playlist'; b.onclick = () => { const t = tracks[+b.dataset.queue]; if (t) M21.pick(t.id); }; });
  root.querySelectorAll('[data-playlist]').forEach(b => {
    b.textContent = '☰'; b.title = 'More';
    b.onclick = () => {
      const i = +b.dataset.playlist, t = tracks[i]; if (!t) return;
      M21.actions(t.title, [['▶ Play next', () => { queue.unshift(i); renderQueue(); toast('Playing next'); }], ['＋ Add to queue', () => { queue.push(i); renderQueue(); toast('Added to queue'); }], ['▤ Add to playlist…', () => M21.pick(t.id)], ['✎ Edit song info', () => editInfo21(t.id)], ['📁 ' + (t.folder ? label(t.folder) : 'Folder unknown'), () => toast(t.folder ? `📁 ${t.folder}` : 'Location is unknown for this song')]]);
    };
  });
});
const _render = render;
render = function () { _render(); if (!$q('.bs21') && $('settings21') && M0X.state.tab === 'settings') paintFolders(); };
paintFolders();

/* ---------- Android Back: never leave the app by accident ---------- */
let lastBack = 0;
window.handleAppBack = () => {
  if (M0X.nav.back()) return true;                                  // closed a sheet / the player / a detail page / went Home
  if (Date.now() - lastBack < 2000) return false;                  // second press within 2 s: let Android minimise the app
  lastBack = Date.now(); toast('Press back again to exit'); return true;
};

/* Browser (GitHub Pages / installed web app): the edge-swipe "back" must not leave the page. Keep a spare history entry and
   answer every back with handleAppBack(); the second back within 2 s is allowed to leave. */
if (!(cap && cap.isNativePlatform && cap.isNativePlatform())) {
  const trap = () => { try { if (!(history.state && history.state.m0x)) history.pushState({ m0x: 1 }, ''); } catch { } };
  document.addEventListener('pointerdown', trap, { passive: true });   // needs a real tap first (browsers ignore earlier history entries)
  window.addEventListener('popstate', () => { if (window.handleAppBack()) { try { history.pushState({ m0x: 1 }, ''); } catch { } } else history.back(); });
}

/* Left-edge swipe to the right = back (close detail / go Home), same as the system Back */
{ const shell = $q('.app-shell'); let e0 = null;
  shell.addEventListener('touchstart', e => { const t = e.touches[0]; e0 = t.clientX <= 40 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
  shell.addEventListener('touchend', e => {
    if (!e0) return; const t = e.changedTouches[0], dx = t.clientX - e0.x, dy = t.clientY - e0.y; e0 = null;
    if (dx > 80 && Math.abs(dy) < 70 && (M0X.nav.depth > 0)) { window.handleAppBack(); if (navigator.vibrate) navigator.vibrate(10); }
  }, { passive: true }); }

/* ---------- Edit song info (title, artist, album, cover) ---------- */
window.editInfo21 = id => {
  const t = tracks.find(x => x.id === id); if (!t) return; let cover = null, clear = false;
  const url = getArtworkURL(t);
  const s = M21.sheet(`<h3>Edit song info</h3>
<div style="display:flex;gap:14px;align-items:center;margin-bottom:12px"><div id="ei21c" style="width:84px;height:84px;border-radius:14px;background:#333 center/cover no-repeat ${url ? `url('${url}')` : ''};display:grid;place-items:center;color:#aaa;font-size:30px">${url ? '' : '♫'}</div>
<div style="display:flex;flex-direction:column;gap:8px"><button class="opt" id="ei21pick" style="padding:8px 10px;background:rgba(127,127,127,.18);width:auto">🖼 Change cover</button><button class="opt" id="ei21clr" style="padding:8px 10px;background:rgba(127,127,127,.18);width:auto">✕ Remove cover</button></div></div>
<div class="sr"><input id="ei21t" placeholder="Title" value="${esc(t.title || '')}"></div>
<div class="sr"><input id="ei21a" placeholder="Artist" value="${esc(t.artist && !/^unknown artist$/i.test(t.artist) ? t.artist : '')}"></div>
<div class="sr"><input id="ei21b" placeholder="Album" value="${esc(t.album || '')}"></div>
<input type="file" id="ei21f" accept="image/*" hidden>
<button class="done ok" id="ei21save" style="width:100%;padding:14px;margin-top:6px">Save</button>
<p style="opacity:.55;font-size:12px;margin:10px 2px 0">Changes are saved in your m0xplaylitz library. The original file is not modified.</p>`);
  s.addEventListener('click', async e => {
    if (e.target.id === 'ei21pick') s.querySelector('#ei21f').click();
    if (e.target.id === 'ei21clr') { cover = null; clear = true; const c = s.querySelector('#ei21c'); c.style.backgroundImage = ''; c.textContent = '♫'; }
    if (e.target.id === 'ei21save') {
      t.title = s.querySelector('#ei21t').value.trim() || t.title; t.artist = s.querySelector('#ei21a').value.trim() || 'Unknown artist'; t.album = s.querySelector('#ei21b').value.trim();
      if (cover) { t.artwork = cover; delete t.thumb; delete t.thumbFor; } else if (clear) { t.artwork = null; delete t.thumb; delete t.thumbFor; }
      t.edited = 1; t.meta20 = 1; await dbPut(t); s.remove(); render(); if (tracks[currentIndex] === t) updateNow(); toast('Saved');
    }
  });
  s.querySelector('#ei21f').onchange = ev => { const f = ev.target.files[0]; if (!f || !f.type.startsWith('image/')) return; cover = f; clear = false; s.querySelector('#ei21c').style.backgroundImage = `url('${URL.createObjectURL(f)}')`; s.querySelector('#ei21c').textContent = ''; };
};

/* ---------- Crossfade: 500 ms watchdog + logs (the 2-deck engine is in app.js) ---------- */
let xfStarting = false;
const _bc = beginCrossfade;
beginCrossfade = async function (s) { if (xfStarting) return; xfStarting = true; console.log('[crossfade] start, fade =', s + 's'); try { await _bc(s); } finally { xfStarting = false; } };
function checkCrossfade() {
  if (!crossfadeEnabled || isFading || xfStarting || currentIndex < 0 || tracks.length < 2) return;
  const a = audios[activeDeck]; if (!a || a.paused || !isFinite(a.duration) || a.duration <= 0) return;
  const fade = Math.min(Number($('fadeRange').value) || 10, a.duration / 2), left = (a.duration - a.currentTime) / (a.playbackRate || 1);
  if (left <= fade + 0.15 && left > 0.3) beginCrossfade(fade);
}
setInterval(checkCrossfade, 500);
$('crossfadeToggle').addEventListener('click', () => console.log('[crossfade] toggle ->', crossfadeEnabled));
$('fadeRange').addEventListener('input', () => { console.log('[crossfade] fade saved:', $('fadeRange').value + 's'); scheduleFade(); });
document.addEventListener('pointerdown', () => { if (typeof audioCtx !== 'undefined' && audioCtx && audioCtx.state === 'suspended') audioCtx.resume().then(() => console.log('[crossfade] AudioContext unlocked')); }, { passive: true });

/* web folder picker: remember the folder of each file so Local Files can filter */
const _add = addFiles;
addFiles = async function (list, ...rest) {
  const files = [...list]; const lists = files.filter(f => /\.m3u8?$/i.test(f.name)); await _add(list, ...rest);
  if (lists.length) importM3Us(await Promise.all(lists.map(async f => ({ name: f.name, text: await f.text(), folder: (f.webkitRelativePath || '').split('/').slice(0, -1).join('/') }))));
  let changed = false;
  for (const f of files) {
    const rel = f.webkitRelativePath; if (!rel || !rel.includes('/')) continue;
    const t = tracks.find(x => x.name === f.name && x.size === f.size); if (!t) continue;
    const dir = rel.split('/').slice(0, -1).join('/'); if (t.folder !== dir) { t.folder = dir; await dbPut(t); changed = true; }
  }
  if (changed) { paintFolders(); render(); }
};


/* ---------- Playlists from .m3u / .m3u8 (e.g. exported from Apple Music with AM2A) ---------- */
const NFC = s => String(s).normalize('NFC');                     // macOS stores accents decomposed (NFD)
function parseM3U(text) {
  const out = []; let ext = null;
  for (let l of String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    l = l.trim(); if (!l) continue;
    if (l.startsWith('#EXTINF:')) { const m = l.match(/^#EXTINF:[^,]*,(.*)$/); ext = m ? m[1].trim() : null; continue; }
    if (l.startsWith('#')) continue;
    out.push({ path: l, title: ext }); ext = null;
  }
  return out;
}
function cleanPath(p) {                                          // decode, unify slashes, drop drive / phone storage prefixes
  let s = String(p).trim().replace(/^file:\/\//i, ''); try { s = decodeURIComponent(s); } catch { }
  s = s.replace(/\\/g, '/').replace(/^[A-Za-z]:/, '').replace(/^\/(storage\/emulated\/0|storage\/[0-9A-Fa-f-]+|sdcard)\//i, '');
  return NFC(s).replace(/^\/+/, '');
}
function joinRel(base, rel) {                                    // base folder + relative path, resolving . and ..
  const out = []; for (const seg of (norm(base) + '/' + rel).split('/')) { if (!seg || seg === '.') continue; if (seg === '..') out.pop(); else out.push(seg); }
  return out.join('/');
}
function buildIndex() {
  const byPath = new Map(), byName = new Map(), byTitle = new Map();
  for (const t of tracks) {
    const name = NFC(t.name || '').toLowerCase(), folder = NFC(norm(t.folder)).toLowerCase();
    if (name) { byPath.set((folder ? folder + '/' : '') + name, t); (byName.get(name) || byName.set(name, []).get(name)).push(t); }
    const ti = NFC(t.title || '').toLowerCase(), ar = NFC(t.artist || '').toLowerCase();
    if (ti) { (byTitle.get(ti) || byTitle.set(ti, []).get(ti)).push(t); (byTitle.get(ar + ' - ' + ti) || byTitle.set(ar + ' - ' + ti, []).get(ar + ' - ' + ti)).push(t); }
  }
  return { byPath, byName, byTitle };
}
function matchEntry(e, base, ix) {
  const raw = e.path, absolute = /^(\/|[A-Za-z]:|file:)/.test(raw), rel = cleanPath(raw);
  const full = (absolute ? rel : joinRel(base, rel)).toLowerCase();
  if (ix.byPath.has(full)) return ix.byPath.get(full);
  const name = full.split('/').pop(), c = ix.byName.get(name) || [];
  if (c.length === 1) return c[0];
  if (c.length > 1) { const dir = full.split('/').slice(0, -1);          // several files with that name: prefer the folder that matches best
    let best = c[0], score = -1; for (const t of c) { const f = NFC(norm(t.folder)).toLowerCase().split('/'); let s = 0; while (s < f.length && s < dir.length && f[f.length - 1 - s] === dir[dir.length - 1 - s]) s++; if (s > score) { score = s; best = t; } } return best; }
  if (e.title) { const k = NFC(e.title).toLowerCase(), t = ix.byTitle.get(k); if (t && t.length === 1) return t[0]; }   // last resort: "#EXTINF" title
  return null;
}
/** list: [{name, text, folder}] -> creates / updates playlists from the songs already in the library. */
function importM3Us(list) {
  const ix = buildIndex(); let made = 0, songs = 0; const missing = [];
  for (const pl of list) {
    const entries = parseM3U(pl.text); if (!entries.length) continue;
    const name = String(pl.name || 'Playlist').replace(/\.(m3u8?|M3U8?)$/, '').trim() || 'Playlist';
    const ids = [];
    for (const e of entries) { const t = matchEntry(e, pl.folder || '', ix); if (t) { if (!ids.includes(t.id)) ids.push(t.id); } else missing.push(cleanPath(e.path).split('/').pop()); }
    if (!ids.length) continue;
    playlists[name] = ids; savePlaylists(); made++; songs += ids.length;           // same name = updated (re-importing keeps the playlist in sync)
    const m = JSON.parse(localStorage.getItem('m0xplaylitz-pl-meta') || '{}'); m[name] = Date.now(); localStorage.setItem('m0xplaylitz-pl-meta', JSON.stringify(m));
  }
  if (made) { window.M21.redraw(); render(); }
  toast(made ? `Imported ${made} playlist${made > 1 ? 's' : ''} · ${songs} songs${missing.length ? ` · ${missing.length} not found (add those songs first)` : ''}` : (list.length ? 'No songs from that playlist are in your library yet. Add the songs first, then import it again.' : 'No playlist files found'));
  return { made, songs, missing };
}
window.importM3Us = importM3Us; window.parseM3U = parseM3U;
async function importNativePlaylists() {
  const p = plug(); if (!p || !p.listPlaylists) return;
  try { const r = await p.listPlaylists(); if (r && r.playlists && r.playlists.length) importM3Us(r.playlists); } catch { }
}
{ const _sd = scanDeviceMusic;                                     // "Find my music" also brings in playlists that sit next to the songs
  scanDeviceMusic = async function () { const r = await _sd.apply(this, arguments); await importNativePlaylists(); return r; }; }
const m3uInput = document.createElement('input'); m3uInput.type = 'file'; m3uInput.id = 'm3uFile21'; m3uInput.multiple = true; m3uInput.hidden = true;
m3uInput.accept = '.m3u,.m3u8,audio/x-mpegurl,application/vnd.apple.mpegurl,text/plain'; document.body.appendChild(m3uInput);
m3uInput.onchange = async e => {
  const list = []; for (const f of e.target.files) list.push({ name: f.name, text: await f.text(), folder: (f.webkitRelativePath || '').split('/').slice(0, -1).join('/') });
  e.target.value = ''; importM3Us(list);
};
window.pickM3U21 = () => m3uInput.click();

/* build info (so you can tell at a glance whether the APK is the new one) */
{ const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform()), v = $q('#ver21');
  if (v) v.textContent = `m0xplaylitz v2.3.5 · ${native ? `Android app · bridge ${window.M0xNative ? '✓' : '✗'} · scanner ${plug() ? '✓' : '✗'}` : 'Browser'}`; }
})();
