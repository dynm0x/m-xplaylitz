/* m0xplaylitz v1.9 — Home, floating glass nav, music-folder scanning. Loads after v18.js. */
(() => {
const $q = s => document.querySelector(s), LS = localStorage;
const toast = msg => { let t = $q('.toast19'); if (!t) { t = document.createElement('div'); t.className = 'toast19'; document.body.appendChild(t); } t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 3200); };
const artStyle = t => { const u = t && getThumbURL(t); return u ? `style="background-image:url('${u}')"` : ''; };
const idxOf = id => tracks.findIndex(t => t.id === id);
const playIds = ids => { const ix = ids.map(idxOf).filter(i => i >= 0); if (!ix.length) return; queue = ix.slice(1); renderQueue(); playTrack(ix[0]); };

/* ---------- Home (quick picks, recommendation, picked for you) ---------- */
const home = document.createElement('section'); home.id = 'home19'; home.hidden = true;
home.innerHTML = '<div class="q19"></div><h2>Recommendation</h2><div class="rec19 glass"></div><h2>Picked for you</h2><div class="pick19"></div>';
$q('.toolbar').after(home);
const seeded = (arr, seed) => { let s = seed; return [...arr].map(x => [(s = (s * 9301 + 49297) % 233280), x]).sort((a, b) => a[0] - b[0]).map(p => p[1]); };
function renderHome() {
  const on = view === 'all' && !$('searchInput').value.trim() && tracks.length > 0;
  document.body.classList.toggle('has-tracks', tracks.length > 0);
  home.hidden = !on; if (!on) return;
  const byId = new Map(tracks.map(t => [t.id, t]));
  const quick = [...new Set([...recent, ...favorites, ...tracks.map(t => t.id)])].map(id => byId.get(id)).filter(Boolean).slice(0, 6);
  $q('.q19').innerHTML = quick.map(t => `<button data-id="${t.id}"><div class="art19" ${artStyle(t)}>${getThumbURL(t) ? '' : '♫'}</div><span class="t">${esc(t.title)}</span></button>`).join('');
  const day = Math.floor(Date.now() / 864e5), mix = seeded(tracks, day).slice(0, 25);
  $q('.rec19').innerHTML = `<div class="art19" ${artStyle(mix[0])}></div><div><small>Daily Mix</small><strong>Made from your library</strong><p>${mix.length} songs · refreshes every day</p><button class="primary-btn" id="mix19">▶ Play mix</button></div>`;
  const seen = new Set(recent.slice(0, 10)), picks = seeded(tracks.filter(t => !seen.has(t.id)), day + 7).slice(0, 12);
  // Picked for you: render the exact scanned artwork URL used by the library rows.
  // Use a real <img> so cover art is not lost as a CSS background on mobile browsers.
  $q('.pick19').innerHTML = (picks.length ? picks : tracks.slice(0, 12)).map(t => {
    const image = getThumbURL(t);
    const art = image
      ? `<div class="pick-art19"><img src="${esc(image)}" alt="${esc(t.title)} cover" loading="lazy" decoding="async" onerror="this.remove();this.parentElement.classList.add('no-art')"></div>`
      : `<div class="pick-art19 no-art" aria-label="No artwork"></div>`;
    return `<button type="button" data-id="${t.id}">${art}<b>${esc(t.title)}</b><i>${esc(t.artist || 'Local file')}</i></button>`;
  }).join('');
  $('mix19').onclick = () => playIds(mix.map(t => t.id));
}
home.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { const i = idxOf(b.dataset.id); if (i >= 0) { queue = []; renderQueue(); playTrack(i); } } });
const _render = render; render = function () { _render(); renderHome(); };
renderHome();

/* ---------- Music-folder scanning ---------- */
const hasPicker = 'showDirectoryPicker' in window;
const hdb = () => new Promise((res, rej) => { const r = indexedDB.open('m0x-folders', 1); r.onupgradeneeded = () => r.result.createObjectStore('h', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const hop = async (mode, fn) => { const d = await hdb(); return new Promise((res, rej) => { const q = fn(d.transaction('h', mode).objectStore('h')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
const folders = () => hop('readonly', s => s.getAll());
async function walk(dir, out) { for await (const [name, h] of dir.entries()) { if (h.kind === 'directory') await walk(h, out); else if (supported.test(name)) out.push(h); } }
async function scanHandle(h, ask) {
  let p = await h.queryPermission({ mode: 'read' });
  if (p !== 'granted') { if (!ask) return 0; p = await h.requestPermission({ mode: 'read' }); if (p !== 'granted') return 0; }
  toast(`Scanning “${h.name}”…`);
  const found = []; await walk(h, found);
  for (let i = 0; i < found.length; i += 20) {
    const files = await Promise.all(found.slice(i, i + 20).map(x => x.getFile()));
    await addFiles(files); toast(`Scanning “${h.name}”… ${Math.min(i + 20, found.length)}/${found.length}`);
  }
  return found.length;
}
async function addFolder() {
  if (!hasPicker) { $('folderPicker').click(); return; }
  try {
    const h = await showDirectoryPicker({ id: 'm0xmusic', mode: 'read', startIn: 'music' });
    await hop('readwrite', s => s.put({ id: crypto.randomUUID(), name: h.name, handle: h }));
    const n = await scanHandle(h, true); toast(n ? `Added ${n} songs from “${h.name}”` : 'No audio files found in that folder'); drawFolders();
  } catch (e) { if (e.name !== 'AbortError') toast('Could not open that folder'); }
}
async function rescanAll(ask) {
  let total = 0; for (const f of await folders()) { try { total += await scanHandle(f.handle, ask); } catch { } }
  if (total || ask) toast(total ? `Library updated · ${total} songs checked` : 'Nothing to rescan — add a folder first');
}
/* Android app: scan a path such as Music/Rock or Download/Songs through the native scanner. */
const nativeFolders = () => { try { return JSON.parse(LS.getItem('m0xplaylitz-scanfolders') || '[]'); } catch { return []; } };
async function scanNative(folder) {
  const plugin = cap && cap.Plugins && cap.Plugins.MusicScanner; if (!plugin) return toast('Folder scan by path needs the Android app');
  try { toast(`Scanning ${folder || 'device'}…`); const r = await plugin.scan(folder ? { folder } : { all: true }); const list = (r && r.tracks) || [];
    if (!list.length) return toast('No songs found there'); await addNativeTracks(list);
    if (folder) LS.setItem('m0xplaylitz-scanfolders', JSON.stringify([...new Set([...nativeFolders(), folder])])); toast(`Added ${list.length} songs`); drawFolders();
  } catch (e) { toast('Scan failed: ' + ((e && e.message) || e)); }
}

/* ---------- Music library sheet ---------- */
const sheet = document.createElement('div'); sheet.className = 'sheet';
sheet.innerHTML = `<div class="sheet-card glass"><h3>Add music</h3><p class="subtle small">Pick a folder and m0xplaylitz finds every song inside, including sub-folders.</p>
<button class="lib-btn" id="l19files">Choose music files<small>Add individual songs</small></button>
<button class="lib-btn" id="l19folder">Scan a music folder<small id="l19hint"></small></button>
<button class="lib-btn" id="l19rescan">Rescan saved folders<small>Picks up new songs you copied in</small></button>
<div id="l19native" hidden><button class="lib-btn" id="l19path">Scan device folder by path<small>Example: Music/Rock or Download/Songs</small></button><button class="lib-btn" id="l19all">Find all audio on this device</button></div>
<label class="tool-label">Saved folders</label><div id="l19list"></div><div class="row"><button class="primary-btn" id="l19close">Done</button></div></div>`;
document.body.appendChild(sheet);
const g = id => document.getElementById(id);
async function drawFolders() {
  const fs = hasPicker ? await folders().catch(() => []) : [], nf = nativeFolders();
  g('l19list').innerHTML = fs.map(f => `<div class="fold19"><b>📁 ${esc(f.name)}</b><button class="text-btn" data-rm="${f.id}">Remove</button></div>`).join('') + nf.map(f => `<div class="fold19"><b>📁 ${esc(f)}</b><button class="text-btn" data-nrescan="${esc(f)}">Rescan</button><button class="text-btn" data-nrm="${esc(f)}">✕</button></div>`).join('') || '<p class="subtle small">No folders saved yet.</p>';
}
const openSheet = () => { g('l19hint').textContent = hasPicker ? 'Remembered, so you can rescan in one tap' : 'Your browser lists the folder once (no saved link)'; g('l19native').hidden = !isNativeApp; drawFolders(); sheet.classList.add('open'); };
sheet.onclick = async e => {
  const t = e.target, rm = t.dataset.rm;
  if (t === sheet || t.id === 'l19close') sheet.classList.remove('open');
  if (t.closest('#l19files')) { sheet.classList.remove('open'); $('filePicker').click(); }
  if (t.closest('#l19folder')) { sheet.classList.remove('open'); addFolder(); }
  if (t.closest('#l19rescan')) { sheet.classList.remove('open'); rescanAll(true); }
  if (t.closest('#l19path')) { const p = prompt('Folder path on your phone (e.g. Music/Rock):', 'Music'); if (p) { sheet.classList.remove('open'); scanNative(p.trim().replace(/^\/+|\/+$/g, '')); } }
  if (t.closest('#l19all')) { sheet.classList.remove('open'); scanNative(''); }
  if (rm) { await hop('readwrite', s => s.delete(rm)); drawFolders(); }
  if (t.dataset.nrm) { LS.setItem('m0xplaylitz-scanfolders', JSON.stringify(nativeFolders().filter(x => x !== t.dataset.nrm))); drawFolders(); }
  if (t.dataset.nrescan) { sheet.classList.remove('open'); scanNative(t.dataset.nrescan); }
};
$('browseBtn').onclick = openSheet; $('addMusicBtn').onclick = openSheet;
const ea = () => $('emptyAddBtn'); document.addEventListener('click', e => { if (e.target.id === 'emptyAddBtn') { e.stopImmediatePropagation(); openSheet(); } }, true);
const mf = document.querySelector('#sheetManage'); // (Settings button added below)
const sc = document.querySelector('.sheet-card .row'); if (sc) { const b = document.createElement('button'); b.className = 'quiet-btn'; b.textContent = 'Music folders'; b.onclick = () => { document.querySelectorAll('.sheet.open').forEach(s => s.classList.remove('open')); openSheet(); }; sc.prepend(b); }

/* ---------- Floating glass nav ---------- */
const nav = document.createElement('nav'); nav.className = 'nav19 glass';
nav.innerHTML = '<button data-n="home" class="on" aria-label="Home">⌂</button><button data-n="lib" aria-label="Playlists">▤</button><button data-n="add" aria-label="Add music">＋</button><button data-n="search" aria-label="Search">⌕</button>';
document.body.appendChild(nav);
nav.onclick = e => {
  const n = e.target.dataset.n; if (!n) return;
  if (n === 'add') return openSheet();
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.n === n));
  if (n === 'home') { $q('.tab[data-view="all"]').click(); scrollTo({ top: 0, behavior: 'smooth' }); }
  if (n === 'lib') { $q('.tab[data-view="playlists"]').click(); $q('.section-heading').scrollIntoView({ behavior: 'smooth' }); }
  if (n === 'search') { $('searchInput').scrollIntoView({ block: 'center', behavior: 'smooth' }); $('searchInput').focus(); }
};

/* ---------- Auto-rescan on launch (only when the browser already allows it) ---------- */
if (hasPicker) setTimeout(() => rescanAll(false), 2500);
})();
