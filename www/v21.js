/* m0xplaylitz v2.1 — bottom bar, Apple-style player, Spotify-style library, Settings page, edge-to-edge + performance. Loads after v20.js. */
(() => {
const $q = s => document.querySelector(s), $a = s => [...document.querySelectorAll(s)], LS = localStorage, P = 'm0xplaylitz-';
const T = id => tracks.find(t => t.id === id);
const owner = () => LS.getItem(P + 'owner') || 'You';
let toastT; const toast = m => { let t = $q('.toast21'); if (!t) { t = document.createElement('div'); t.className = 'toast21'; document.body.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); };

/* ---------- Edge-to-edge: insets from the Android shell (or CSS env() in a browser) + theme sync ---------- */
window.m0xInsets = (t, b, kb) => { const r = document.documentElement.style; r.setProperty('--sat', t + 'px'); r.setProperty('--sab', b + 'px'); r.setProperty('--kb', kb + 'px'); document.body.classList.toggle('kb21', kb > 0); if (kb > 0 && document.activeElement && document.activeElement.scrollIntoView) setTimeout(() => document.activeElement.scrollIntoView({ block: 'center' }), 60); };
window.applyInsets = (t, b) => window.m0xInsets(t, b, 0);
try { const s = window.M0xNative && M0xNative.insets(); if (s) { const [a, b, c] = s.split(',').map(Number); m0xInsets(a, b, c); } } catch { }
if (LS.getItem(P + 'theme') === null) document.body.classList.add('dark');          // dark by default
let lastDark = null;
function syncTheme() {
  const d = document.body.classList.contains('dark'); if (d === lastDark) return; lastDark = d;
  const c = d ? '#050507' : '#F2F4F7'; const m = $q('meta[name=theme-color]'); if (m) m.content = c;
  document.documentElement.classList.toggle('dark21', d);
  try { window.M0xNative && M0xNative.setTheme(d, c); } catch { }
}
new MutationObserver(syncTheme).observe(document.body, { attributes: true, attributeFilter: ['class'] }); syncTheme();

/* ---------- Settings page: crossfade, playback tools, equalizer (+ appearance/backup) ---------- */
const mainCol = $q('.main-column');
const st = document.createElement('section'); st.id = 'settings21'; st.innerHTML = '<h2>Settings</h2>';
['.crossfade-card', '.tools-card', '.eq-card'].forEach(s => { const el = $q(s); if (el) st.appendChild(el); });
st.insertAdjacentHTML('beforeend', `<div class="glass set21" style="padding:20px"><p class="eyebrow" style="margin:0">MORE</p><button id="set21look">Appearance, stats &amp; backup<small>Skins, glass blur, listening stats, Vault</small></button><button id="set21m3u">Import playlists (.m3u)<small>Playlists exported from Apple Music (AM2A) or other apps</small></button><button id="set21files">Import songs<small>Pick files from the Files app, Google Drive or other clouds</small></button><button id="set21scan">Music folders<small>Scan a folder or rescan saved ones</small></button><p id="ver21">m0xplaylitz</p></div>`);
mainCol.appendChild(st);
$('set21look').onclick = () => { const g = $q('.top-actions .icon-btn[title="Settings"]'); if (g) g.click(); };
$('set21scan').onclick = () => $('addMusicBtn').click();
$('set21files').onclick = () => $('filePicker').click();
$('set21m3u').onclick = () => window.pickM3U21 && window.pickM3U21();
const fr = $('fadeRange'), savedFade = LS.getItem(P + 'fade');
if (savedFade) fr.value = savedFade; $('fadeValue').textContent = `${fr.value} seconds`;
fr.addEventListener('input', () => LS.setItem(P + 'fade', fr.value));
$q('.avatar') && ($q('.avatar').onclick = () => go('playlists'));

/* ---------- Home: keep search off Home; search lives on its own tab ---------- */
const home = $('home19');
const sub = document.createElement('div'); sub.id = 'subtabs21'; sub.className = 'sub21';
sub.innerHTML = '<button data-v="all" class="on">All</button><button data-v="favorites">Favorites</button><button data-v="recent">Recently played</button>';
$q('.section-heading').before(sub);
const hint = document.createElement('p'); hint.id = 'hint21'; hint.textContent = 'Type to search your library'; $('trackList').before(hint);

/* ---------- Bottom bar + tab routing ---------- */
const TABS = ['home', 'search', 'playlists', 'settings'];
const S = M0X.state;
const bar = document.createElement('nav'); bar.className = 'bar21'; bar.setAttribute('aria-label', 'Main');
bar.innerHTML = '<button data-t="home"><i>⌂</i><span>Home</span></button><button data-t="search"><i>⌕</i><span>Search</span></button><button data-t="playlists"><i>▤</i><span>Library</span></button><button data-t="settings"><i>⚙</i><span>Settings</span></button>';
document.body.appendChild(bar);
bar.onclick = e => { const b = e.target.closest('[data-t]'); if (b) go(b.dataset.t); };
const setView = v => { const b = $q(`.tab[data-view="${v}"]`); if (b) b.click(); };
function go(t, o = {}) {
  const same = S.tab === t && !S.detail && !o.force;
  M0X.ui.dismissKeyboard(t === 'search');
  if (same) { scrollTo({ top: 0, behavior: 'smooth' }); if (t === 'search') setTimeout(() => $('searchInput').focus(), 0); return; }
  S.tab = t; visibleRows = 20; S.detail = null;
  TABS.forEach(x => document.body.classList.toggle('t21-' + x, x === t));
  bar.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  if (t !== 'search') $('searchInput').value = '';
  setView(t === 'home' ? S.sub : 'all');
  if (t === 'playlists') renderLib();
  if (t === 'search') setTimeout(() => $('searchInput').focus(), 120);
  scrollTo({ top: 0, behavior: o.force ? 'auto' : 'smooth' });
}
sub.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; S.sub = b.dataset.v; visibleRows = 20; sub.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); setView(S.sub); };
$('searchInput').addEventListener('input', () => document.body.classList.toggle('q21', !!$('searchInput').value.trim()));

/* swipe left/right on the page to change tab: Home → Search → Playlists → Settings (clamped) */
let sw = null, swiping = false;
const shell = $q('.app-shell');
shell.addEventListener('touchstart', e => { const t = e.touches[0]; swiping = false; sw = { x: t.clientX, y: t.clientY, t: Date.now(), ok: t.clientX > 40 && !e.target.closest('input,select,textarea,.pick19,.q19,.pills21,.tools21,.sub21,.lf21,.bs21') }; }, { passive: true });
shell.addEventListener('touchmove', e => {
  if (!sw || !sw.ok) return; const t = e.touches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
  if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy) * 1.5) swiping = true;                                           // tab swipe, not a scroll
}, { passive: true });
shell.addEventListener('touchend', e => {
  if (!sw || !sw.ok || !swiping) { sw = null; return; } const dx = e.changedTouches[0].clientX - sw.x;
  if (Math.abs(dx) > 80 && Date.now() - sw.t < 500) { const i = Math.max(0, Math.min(TABS.length - 1, TABS.indexOf(S.tab) + (dx < 0 ? 1 : -1))); if (TABS[i] !== S.tab) { go(TABS[i]); if (navigator.vibrate) navigator.vibrate(10); } }
  sw = null; swiping = false;
}, { passive: true });

/* ---------- render hook: Home/list visibility, 20-at-a-time list, playlist picker, art thumbs ---------- */
const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { appendMoreRows(); const m = $('more21'); if (m) { io.unobserve(m); io.observe(m); } } }, { rootMargin: '600px' });
const _render = render;
render = function () {
  _render();
  document.body.classList.toggle('q21', !!$('searchInput').value.trim());
  if (home) home.hidden = !(S.tab === 'home' && S.sub === 'all' && tracks.length > 0 && !$('searchInput').value.trim());
  io.disconnect(); const more = $('more21'); if (more) io.observe(more);
  if (S.tab === 'playlists' && !$q('.bs21')) renderLib();
  thumbs();
};

rowHooks.push(root => root.querySelectorAll('[data-playlist]').forEach(b => b.onclick = () => { const t = tracks[+b.dataset.playlist]; if (t) pickPlaylist(t.id); }));

/* 200×200 WebP thumbnails for lists (full art stays for the player) */
let thumbBusy = false;
const makeThumb = url => new Promise(res => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 200; const s = Math.min(i.naturalWidth, i.naturalHeight) || 1; c.getContext('2d').drawImage(i, (i.naturalWidth - s) / 2, (i.naturalHeight - s) / 2, s, s, 0, 0, 200, 200); c.toBlob(b => res(b), 'image/webp', .8); }; i.onerror = () => res(null); i.src = url; });
async function thumbs() {
  if (thumbBusy) return; thumbBusy = true; let changed = false;
  try {
    for (const t of tracks) {
      if (!t.artwork) continue; const u = getArtworkURL(t); if (!u) continue;
      const key = (t.artwork && (t.artwork.size || String(t.artwork).length)) || 0;
      if (t.thumb && t.thumbFor === key) continue;
      const b = await makeThumb(u); if (b) { const old = t.thumb; t.thumb = b; t.thumbFor = key; await dbPut(t); if (old instanceof Blob && thumbURLs.has(old)) { URL.revokeObjectURL(thumbURLs.get(old)); thumbURLs.delete(old); } changed = true; }
      await new Promise(r => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 40)));
    }
  } catch (e) { console.warn('thumbs:', e); }
  thumbBusy = false; if (changed) render();
}

/* ---------- Bottom-sheet helpers ---------- */
function sheet21(html) {
  M0X.ui.rememberFocus();
  const s = document.createElement('div'); s.className = 'bs21'; s.innerHTML = `<div class="bs21-card"><i class="grab"></i>${html}</div>`;
  s.addEventListener('click', e => { if (e.target === s) { s.remove(); M0X.ui.restoreFocus(); } }); document.body.appendChild(s); requestAnimationFrame(() => s.classList.add('in')); return s;
}
function actions(title, items) {
  const s = sheet21(`<h3>${esc(title)}</h3>` + items.map((it, i) => `<button class="opt" data-k="${i}">${it[0]}</button>`).join(''));
  s.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { s.remove(); items[+b.dataset.k][1](); } });
}
function pickPlaylist(trackId) {
  const names = Object.keys(playlists);
  const s = sheet21(`<h3>Add to playlist</h3><button class="opt" data-n="__new">＋ New playlist</button>` + names.map(n => `<button class="opt" data-n="${esc(n)}">▤ ${esc(n)} <small style="opacity:.55;margin-left:auto">${playlists[n].includes(trackId) ? '✓ added' : playlists[n].length}</small></button>`).join(''));
  s.addEventListener('click', e => {
    const b = e.target.closest('[data-n]'); if (!b) return; let n = b.dataset.n;
    if (n === '__new') { n = (prompt('Name your playlist:') || '').trim(); if (!n) return; if (playlists[n]) return toast('That playlist already exists'); playlists[n] = []; }
    if (!playlists[n].includes(trackId)) playlists[n].push(trackId); savePlaylists(); touch(n); s.remove(); toast(`Added to ${n}`); if (S.tab === 'playlists') renderLib();
  });
}

/* ---------- Library (Spotify style) ---------- */
let libPill = 'playlists', libSort = 'recents', libList = false, editMode = false, shuf = false, sortIdx = 0;
const meta = () => { try { return JSON.parse(LS.getItem(P + 'pl-meta') || '{}'); } catch { return {}; } };
const touch = n => { const m = meta(); m[n] = Date.now(); LS.setItem(P + 'pl-meta', JSON.stringify(m)); };
const albumOf = t => t.album || 'Unknown album';
const dur = s => { const h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return h ? `${h}h ${m}min` : `${m} min`; };
const tile = (t, big) => { const u = t && (big ? (getArtworkURL(t) || getThumbURL(t)) : getThumbURL(t)); return u ? `<div class="c" style="background-image:url('${u}')"></div>` : '<div class="c">♫</div>'; };
const cover = (list, big) => list.length >= 4 ? `<div class="cov4">${list.slice(0, 4).map(t => tile(t, big)).join('')}</div>` : `<div class="cov1">${tile(list.find(x => getThumbURL(x)) || list[0], big)}</div>`;
const FOLDER = '<div class="cov1"><div class="c folder"><svg viewBox="0 0 24 24"><path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"/></svg></div></div>';
const lib = document.createElement('section'); lib.id = 'lib21'; lib.className = 'lib21';
const det = document.createElement('section'); det.id = 'plDetail21'; det.hidden = true;
mainCol.append(lib, det);

const plays = () => { try { return (JSON.parse(localStorage.getItem('m0xplaylitz-stats')) || {}).plays || {}; } catch { return {}; } };
const SMART = { fav: ['Favorites', 'c smart-fav', '♥'], recent: ['Recently Played', 'c smart-recent', '◷'] }; // Most Played is Home-only
function smartList(kind) {
  if (kind === 'fav') return tracks.filter(t => favorites.has(t.id));
  if (kind === 'recent') return recent.map(T).filter(Boolean);
  if (kind === 'most') { const p = plays(); return tracks.filter(t => p[t.id] > 0).sort((a, b) => p[b.id] - p[a.id]).slice(0, 50); }
  return [];
}
const artistOf = t => (t.artist && !/^unknown artist$/i.test(t.artist)) ? t.artist : 'Unknown artist';
function folderNodes() {                                         // every folder that holds songs (and its parents) with a song count
  const m = new Map();
  tracks.forEach(t => { const f = String(t.folder || '').replace(/^\/+|\/+$/g, ''); if (!f) return; const parts = f.split('/'); for (let i = 1; i <= parts.length; i++) { const p = parts.slice(0, i).join('/'); m.set(p, (m.get(p) || 0) + 1); } });
  return [...m].map(([path, count]) => ({ path, count })).sort((a, b) => (a.path.startsWith('Music') ? 0 : 1) - (b.path.startsWith('Music') ? 0 : 1) || a.path.localeCompare(b.path));
}
const inFolder = (t, p) => { const f = String(t.folder || '').replace(/^\/+|\/+$/g, ''); return f === p || f.startsWith(p + '/'); };
function renderLib() {
  if (S.detail) { lib.hidden = true; det.hidden = false; return renderDetail(); }
  lib.hidden = false; det.hidden = true;
  let body = '';
  if (libPill === 'playlists') {
    const m = meta(); let names = Object.keys(playlists);
    if (libSort === 'az') names.sort((a, b) => a.localeCompare(b)); else if (libSort === 'recents') names.sort((a, b) => (m[b] || 0) - (m[a] || 0)); else names = names.reverse().reverse();
    const cards = [];
    Object.entries(SMART).forEach(([k, [nm, cls, glyph]]) => { const l = smartList(k); if (tracks.length) cards.push(`<button class="pl21" data-open="${k}" data-name="${nm}"><div class="cv"><div class="cov1"><div class="${cls}">${glyph}</div></div></div><div><b>${nm}</b><span>Smart playlist • ${l.length} songs</span></div></button>`); });
    if (tracks.length) cards.push(`<button class="pl21" data-open="local" data-name="Local Files"><div class="cv">${FOLDER}</div><div><b>Local Files</b><span>Playlist • ${esc(owner())}</span></div></button>`);
    names.forEach(n => { const l = playlists[n].map(T).filter(Boolean); cards.push(`<button class="pl21" data-open="playlist" data-name="${esc(n)}"><div class="cv">${l.length ? cover(l) : '<div class="cov1"><div class="c">♫</div></div>'}</div><div><b>${esc(n)}</b><span>Playlist • ${esc(owner())}</span></div></button>`); });
    body = cards.length ? `<div class="grid21 ${libList ? 'list' : ''}">${cards.join('')}</div>` : '<p class="subtle" style="text-align:center;padding:40px 0">No playlists yet. Tap ＋ to create one.</p>';
  } else if (libPill === 'albums') {
    const g = new Map(); tracks.forEach(t => { const k = albumOf(t); (g.get(k) || g.set(k, []).get(k)).push(t); });
    body = g.size ? `<div class="grid21 ${libList ? 'list' : ''}">${[...g].map(([n, l]) => `<button class="pl21" data-open="album" data-name="${esc(n)}"><div class="cv">${cover(l)}</div><div><b>${esc(n)}</b><span>Album • ${esc(l[0].artist || 'Unknown artist')}</span></div></button>`).join('')}</div>` : '<p class="subtle" style="text-align:center;padding:40px 0">Add music to see albums.</p>';
  } else if (libPill === 'artists') {
    const g = new Map(); tracks.forEach(t => { const k = artistOf(t); (g.get(k) || g.set(k, []).get(k)).push(t); });
    body = g.size ? `<div class="grid21 ${libList ? 'list' : ''}">${[...g].sort((a, b) => a[0].localeCompare(b[0])).map(([n, l]) => `<button class="pl21" data-open="artist" data-name="${esc(n)}"><div class="cv">${cover(l)}</div><div><b>${esc(n)}</b><span>Artist • ${l.length} song${l.length === 1 ? '' : 's'}</span></div></button>`).join('')}</div>` : '<p class="subtle" style="text-align:center;padding:40px 0">Add music to see artists.</p>';
  } else if (libPill === 'folders') {
    const ns = folderNodes();
    body = ns.length ? `<div class="grid21 ${libList ? 'list' : ''}">${ns.map(n => `<button class="pl21" data-open="folder" data-name="${esc(n.path)}"><div class="cv">${FOLDER}</div><div><b>${esc(window.folderLabel21 ? folderLabel21(n.path) : n.path)}</b><span>${esc(n.path)} • ${n.count}</span></div></button>`).join('')}</div>` : '<p class="subtle" style="text-align:center;padding:40px 0">No folders yet. Use Settings → Pick a folder or Scan All Music.</p>';
  } else {
    body = tracks.length ? tracks.map(t => `<div class="row21" data-play="${t.id}"><div class="cv">${cover([t])}</div><div class="i"><b>${esc(t.title)}</b><span><i class="dl" style="font-style:normal;color:#1db954">↓</i> ${esc(t.artist || 'Unknown artist')}</span></div></div>`).join('') : '<p class="subtle" style="text-align:center;padding:40px 0">Nothing on this device yet.</p>';
  }
  lib.innerHTML = `<div class="lh"><h2>Your Library</h2><div><button data-a="m3u" aria-label="Import .m3u playlist" title="Import .m3u playlist">⇪</button><button data-a="create" aria-label="Create playlist">＋</button></div></div>
<div class="pills21">${[['playlists', 'Playlists'], ['artists', 'Artists'], ['albums', 'Albums'], ['folders', 'Folders'], ['downloaded', 'Songs']].map(([k, l]) => `<button data-p="${k}" class="${libPill === k ? 'on' : ''}">${l}</button>`).join('')}</div>
<div class="ls"><button data-a="sort">↓↑ ${{ recents: 'Recents', az: 'A–Z', created: 'Created' }[libSort]}</button><button data-a="layout">${libList ? '▦' : '☰'}</button></div>${body}`;
}
lib.onclick = e => {
  const t = e.target.closest('button,[data-play]'); if (!t) return;
  if (t.dataset.p) { libPill = t.dataset.p; return renderLib(); }
  if (t.dataset.open) { S.detail = { kind: t.dataset.open, name: t.dataset.name }; editMode = false; scrollTo({ top: 0 }); return renderLib(); }
  if (t.dataset.play) return playList(tracks.map(x => x.id), t.dataset.play);
  const a = t.dataset.a;
  if (a === 'search') go('search'); if (a === 'create') createPl(); if (a === 'm3u' && window.pickM3U21) window.pickM3U21();
  if (a === 'sort') { libSort = { recents: 'az', az: 'created', created: 'recents' }[libSort]; renderLib(); }
  if (a === 'layout') { libList = !libList; renderLib(); }
};
function createPl() {
  const n = (prompt('Name your playlist:') || '').trim(); if (!n) return;
  if (playlists[n]) return toast('That playlist already exists');
  playlists[n] = []; savePlaylists(); touch(n); S.detail = { kind: 'playlist', name: n }; renderLib();
}
function dTracks() {
  if (!S.detail) return [];
  if (S.detail.kind === 'playlist') return (playlists[S.detail.name] || []).map(T).filter(Boolean);
  if (S.detail.kind === 'local') return tracks.filter(t => !window.folderFilter21 || window.folderFilter21(t));
  if (SMART[S.detail.kind]) return smartList(S.detail.kind);
  if (S.detail.kind === 'artist') return tracks.filter(t => artistOf(t) === S.detail.name);
  if (S.detail.kind === 'folder') return tracks.filter(t => inFolder(t, S.detail.name));
  return tracks.filter(t => albumOf(t) === S.detail.name);
}
let detailChunkObserver = null;
const DETAIL_CHUNK_SIZE = 25;
function detailSongRow(t, i, isPl, cur, kind) {
  return `<div class="srow ${cur && cur.id === t.id ? 'playing' : ''}" data-id="${esc(t.id)}"><div class="cv">${cover([t])}</div><div class="i"><b>${esc(t.title)}</b><span><i class="dl" style="font-style:normal">↓</i> ${esc(t.artist || 'Unknown artist')}${kind === 'local' ? ' • ' + esc(t.album || (t.folder ? (window.folderLabel21 ? window.folderLabel21(t.folder) : t.folder) : 'Local Files')) : ''}</span></div>${editMode && isPl ? `<button data-s="up" data-i="${i}">↑</button><button data-s="dn" data-i="${i}">↓</button><button data-s="rm" data-i="${i}">−</button>` : '<button data-s="menu" aria-label="More">⋮</button>'}</div>`;
}
function startDetailChunking(list, isPl, cur, kind) {
  if (detailChunkObserver) { detailChunkObserver.disconnect(); detailChunkObserver = null; }
  const host = det.querySelector('.dsongs');
  if (!host || list.length <= DETAIL_CHUNK_SIZE) return;
  let cursor = DETAIL_CHUNK_SIZE;
  const sentinel = document.createElement('div');
  sentinel.className = 'dsongs-sentinel21';
  sentinel.setAttribute('aria-hidden', 'true');
  sentinel.style.cssText = 'height:1px;width:100%;pointer-events:none';
  host.appendChild(sentinel);
  const appendNext = () => {
    if (!sentinel.isConnected) return;
    const end = Math.min(cursor + DETAIL_CHUNK_SIZE, list.length);
    let html = '';
    for (let i = cursor; i < end; i++) html += detailSongRow(list[i], i, isPl, cur, kind);
    sentinel.insertAdjacentHTML('beforebegin', html);
    cursor = end;
    if (cursor >= list.length) {
      if (detailChunkObserver) detailChunkObserver.disconnect();
      detailChunkObserver = null;
      sentinel.remove();
    }
  };
  if ('IntersectionObserver' in window) {
    detailChunkObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        detailChunkObserver.unobserve(sentinel);
        appendNext();
        if (sentinel.isConnected && detailChunkObserver) detailChunkObserver.observe(sentinel);
      }
    }, { root: null, rootMargin: '700px 0px', threshold: 0 });
    detailChunkObserver.observe(sentinel);
  } else {
    const onScroll = () => {
      if (!sentinel.isConnected) { window.removeEventListener('scroll', onScroll); return; }
      const r = sentinel.getBoundingClientRect();
      if (r.top < window.innerHeight + 700) appendNext();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
}
function renderDetail() {
  const list = dTracks(), isPl = S.detail.kind === 'playlist', kind = S.detail.kind, total = list.reduce((s, t) => s + (t.duration || 0), 0), cur = tracks[currentIndex];
  const firstRows = list.slice(0, DETAIL_CHUNK_SIZE).map((t, i) => detailSongRow(t, i, isPl, cur, kind)).join('');
  det.innerHTML = `<button class="back21" data-a="back" aria-label="Back">←</button>
<div class="dcov">${kind === 'local' || kind === 'folder' ? FOLDER : SMART[kind] ? `<div class="cov1"><div class="${SMART[kind][1]}" style="font-size:72px">${SMART[kind][2]}</div></div>` : list.length ? cover(list, true) : '<div class="cov1"><div class="c">♫</div></div>'}</div>
<h1 class="dname">${esc(S.detail.name)}</h1>
<div class="down"><span class="av">${esc(owner().charAt(0).toUpperCase())}</span><b>${esc(owner())}</b></div>
<div class="dmeta">${total ? dur(total) + ' • ' : ''}${list.length} song${list.length === 1 ? '' : 's'}</div>
<div class="dact">${isPl ? '<button class="addm21" data-a="add"><i>+</i> Add music</button>' : kind === 'local' && window.localTabs21 ? window.localTabs21() : '<span></span>'}<div class="dplay"><button class="shuf21 ${shuf ? 'on' : ''}" data-a="shuf" aria-label="Shuffle">⤨</button><button class="play21" data-a="play" aria-label="Play">▶</button></div></div>
${isPl ? `<div class="tools21"><button data-a="add">+ Add</button><button data-a="edit">${editMode ? '✓ Done' : '☰ Edit'}</button><button data-a="sort">⇅ Sort</button><button data-a="rename">✎ Name &amp; details</button><button data-a="more">⋮ More</button></div>` : ''}
${!isPl && list.length ? '<div class="tools21"><button data-a="savepl">＋ Save as playlist</button></div>' : ''}
<div class="dsongs">${list.length ? firstRows : '<p class="subtle" style="text-align:center;padding:30px 0">No songs yet.' + (isPl ? ' Tap “Add music”.' : '') + '</p>'}</div>`;
  if (list.length > DETAIL_CHUNK_SIZE) startDetailChunking(list, isPl, cur, kind);
}
function playList(ids, start) {
  const all = ids.map(id => tracks.findIndex(t => t.id === id)).filter(i => i >= 0); if (!all.length) return toast('Nothing to play yet');
  const shuffleArr = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const s = start ? tracks.findIndex(t => t.id === start) : -1, p = all.indexOf(s); let first, rest;
  if (p >= 0) { first = s; rest = shuf ? shuffleArr(all.filter(i => i !== s)) : all.slice(p + 1); }
  else { const o = shuf ? shuffleArr([...all]) : all; first = o[0]; rest = o.slice(1); }
  queue = rest; renderQueue(); playTrack(first);
}
const savePl = n => { savePlaylists(); touch(n); renderDetail(); };
det.onclick = e => {
  const b = e.target.closest('button,.srow'); if (!b) return; if (b.dataset.lf !== undefined) return window.selectLocalFilter21(b.dataset.lf); const a = b.dataset.a, n = S.detail.name, ids = playlists[n];
  if (a === 'back') { S.detail = null; editMode = false; return renderLib(); }
  if (a === 'savepl') {
    const base = S.detail.kind === 'local' ? (window.folderLabel21 && sel21() ? window.folderLabel21(sel21()) : 'Local Files') : S.detail.kind === 'folder' ? (window.folderLabel21 ? folderLabel21(S.detail.name) : S.detail.name) : S.detail.name; let nm = (prompt('Playlist name:', base) || '').trim(); if (!nm) return;
    if (playlists[nm]) nm += ' ' + (Object.keys(playlists).length + 1);
    playlists[nm] = dTracks().map(t => t.id); savePlaylists(); touch(nm); toast(`Playlist “${nm}” saved (${playlists[nm].length} songs)`); S.detail = { kind: 'playlist', name: nm }; return renderLib();
  }
  if (a === 'play') return playList(dTracks().map(t => t.id));
  if (a === 'shuf') { shuf = !shuf; return renderDetail(); }
  if (a === 'add') return addMusic();
  if (a === 'edit') { editMode = !editMode; return renderDetail(); }
  if (a === 'sort') { const k = ['title', 'artist', 'added'][sortIdx++ % 3]; const by = id => { const t = T(id) || {}; return k === 'added' ? (t.added || 0) : (t[k] || '').toLowerCase(); }; ids.sort((x, y) => k === 'added' ? by(y) - by(x) : by(x) < by(y) ? -1 : 1); toast('Sorted by ' + (k === 'added' ? 'recently added' : k)); return savePl(n); }
  if (a === 'rename') {
    const nw = (prompt('Playlist name:', n) || '').trim(); if (!nw || nw === n) return; if (playlists[nw]) return toast('That name is taken');
    const o = {}; Object.keys(playlists).forEach(k => o[k === n ? nw : k] = playlists[k]); playlists = o; const m = meta(); m[nw] = Date.now(); delete m[n]; LS.setItem(P + 'pl-meta', JSON.stringify(m)); S.detail.name = nw; savePlaylists(); return renderDetail();
  }
  if (a === 'more') return actions(n, [
    ['↗ Share', async () => { const text = `${n}\n` + dTracks().map(t => `• ${t.title} — ${t.artist || ''}`).join('\n'); try { if (navigator.share) await navigator.share({ title: n, text }); else { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); } } catch { } }],
    ['↓ Download list', () => { const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([JSON.stringify({ name: n, tracks: dTracks().map(t => ({ title: t.title, artist: t.artist })) }, null, 1)], { type: 'application/json' })); a2.download = n.replace(/[^\w-]+/g, '_') + '.json'; a2.click(); }],
    ['🗑 Delete playlist', () => { if (confirm(`Delete playlist “${n}”?`)) { delete playlists[n]; savePlaylists(); S.detail = null; renderLib(); } }]]);
  const s = b.dataset.s, row = b.closest('.srow'), id = row && row.dataset.id, i = +b.dataset.i;
  if (s === 'up' && i > 0) { [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; return savePl(n); }
  if (s === 'dn' && i < ids.length - 1) { [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; return savePl(n); }
  if (s === 'rm') { playlists[n] = ids.filter((x, k) => k !== i); return savePl(n); }
  if (s === 'menu') return actions((T(id) || {}).title || 'Song', [
    ['▶ Play next', () => { const k = tracks.findIndex(t => t.id === id); if (k >= 0) { queue.unshift(k); renderQueue(); toast('Playing next'); } }],
    ['＋ Add to queue', () => { const k = tracks.findIndex(t => t.id === id); if (k >= 0) { queue.push(k); renderQueue(); toast('Added to queue'); } }],
    ['▤ Add to playlist…', () => pickPlaylist(id)],
    ['✎ Edit song info', () => { if (window.editInfo21) editInfo21(id); }],
    ...(S.detail.kind === 'playlist' ? [['− Remove from this playlist', () => { playlists[n] = playlists[n].filter(x => x !== id); savePl(n); }]] : [])]);
  if (row) playList(dTracks().map(t => t.id), id);
};

/* Add music to playlist sheet */
function addMusic() {
  const n = S.detail.name, sel = new Set(); let q = '';
  const s = sheet21(`<h3>Add music to ${esc(n)}</h3><div class="sr"><span>⌕</span><input id="am21q" placeholder="Search your songs…"></div>
<div class="two"><button id="am21dev">📁 From device</button><button id="am21liked">♡ Liked Songs</button></div>
<input type="file" id="am21file" accept="audio/*" multiple hidden>
<div class="selrow"><span><b id="am21n">0</b> selected</span><button class="done" id="am21done">Done</button></div><div id="am21list"></div>`);
  const draw = () => {
    const have = new Set(playlists[n] || []), l = tracks.filter(t => !have.has(t.id) && `${t.title} ${t.artist}`.toLowerCase().includes(q));
    s.querySelector('#am21list').innerHTML = l.map(t => `<div class="add-row ${sel.has(t.id) ? 'sel' : ''}" data-id="${esc(t.id)}"><div class="cv">${cover([t])}</div><div class="i"><b>${esc(t.title)}</b><span>${esc(t.artist || 'Unknown artist')}</span></div><div class="ck">${sel.has(t.id) ? '✓' : ''}</div></div>`).join('') || '<p class="subtle" style="text-align:center;padding:20px">All songs are already in this playlist.<br>Tap “From device” to add new files.</p>';
    s.querySelector('#am21n').textContent = sel.size; const d = s.querySelector('#am21done'); d.classList.toggle('ok', sel.size > 0); d.textContent = sel.size ? `Done · ${sel.size}` : 'Done';
  };
  s.addEventListener('input', e => { if (e.target.id === 'am21q') { q = e.target.value.toLowerCase(); draw(); } });
  s.addEventListener('click', e => {
    const r = e.target.closest('.add-row'); if (r) { const id = r.dataset.id; sel.has(id) ? sel.delete(id) : sel.add(id); return draw(); }
    if (e.target.id === 'am21dev') s.querySelector('#am21file').click();
    if (e.target.id === 'am21liked') { tracks.filter(t => favorites.has(t.id)).forEach(t => sel.add(t.id)); draw(); }
    if (e.target.id === 'am21done' && sel.size) { const l = playlists[n] || (playlists[n] = []); sel.forEach(id => { if (!l.includes(id)) l.push(id); }); savePlaylists(); touch(n); s.remove(); toast(`${sel.size} song${sel.size > 1 ? 's' : ''} added to ${n}`); renderDetail(); }
  });
  s.querySelector('#am21file').onchange = async e => {
    const files = [...e.target.files]; await addFiles(files);
    files.forEach(f => { const t = tracks.find(x => x.name === f.name && x.size === f.size); if (t) sel.add(t.id); }); draw();
  };
  draw();
}

/* ---------- Full-screen player (Apple Music style) ---------- */
const np = $q('.np'), inn = np.querySelector('.np-in');
const dim = document.createElement('div'); dim.className = 'np-dim'; np.insertBefore(dim, inn);
const top = inn.querySelector('.np-top'), fav = $('npFav'), pill = inn.querySelector('.np-pill');
const mk = (id, txt, label) => { const b = document.createElement('button'); b.id = id; b.textContent = txt; b.setAttribute('aria-label', label); return b; };
const more = mk('npMore', '•••', 'More'), addB = mk('npAdd', '⊕', 'Add to playlist');
top.append(more); pill.append(fav, addB);
new MutationObserver(() => fav.classList.toggle('on', fav.textContent.trim() === '♥')).observe(fav, { childList: true, characterData: true, subtree: true });
const ctl = inn.querySelector('.np-ctl'), shB = mk('npShuf', '⤨', 'Shuffle'), rpB = mk('npRep', '↻', 'Repeat');
ctl.prepend(shB); ctl.append(rpB);
const syncMode = () => { shB.classList.toggle('on', shuffle); rpB.classList.toggle('on', repeat); };
shB.onclick = () => { $('shuffleBtn').click(); syncMode(); }; rpB.onclick = () => { $('repeatBtn').click(); syncMode(); };
const sheet = document.createElement('div'); sheet.className = 'np-sheet';
const peek = document.createElement('div'); peek.className = 'np-peek'; peek.innerHTML = '<i class="grab"></i><div class="pk"><b id="npPk">Lyrics</b><span>›</span></div>';
sheet.append(peek, inn.querySelector('.np-tabs'), $('npPanel')); np.appendChild(sheet);
const setSheet = o => sheet.classList.toggle('open', o);
peek.onclick = () => setSheet(!sheet.classList.contains('open'));
function peekText() {
  const has = !!$('npPanel').querySelector('.ly'); let txt = 'Lyrics';
  if (!has) { const nx = queue.length ? tracks[queue[0]] : tracks.length > 1 && !shuffle ? tracks[(currentIndex + 1) % tracks.length] : null; txt = nx ? 'Next up · ' + nx.title : 'Queue & tools'; }
  $('npPk').textContent = txt;
}
new MutationObserver(peekText).observe($('npPanel'), { childList: true });
const seekGuard = () => { try { if (!window.M0xNative) return; const open = np.classList.contains('open'), r = $('npSeek').getBoundingClientRect(), d = devicePixelRatio || 1, pad = 16;
  M0xNative.setPlayerOpen(open); M0xNative.setSeekExclusion(open ? Math.round((r.left - pad) * d) : 0, open ? Math.round((r.top - pad) * d) : 0, open ? Math.round((r.right + pad) * d) : 0, open ? Math.round((r.bottom + pad) * d) : 0); } catch { } };
new MutationObserver(() => { if (np.classList.contains('open')) { syncMode(); setSheet(false); peekText(); } setTimeout(seekGuard, 400); }).observe(np, { attributes: true, attributeFilter: ['class'] });
const _updNow = updateNow; updateNow = function () { _updNow(); peekText(); };
addB.onclick = () => { const t = tracks[currentIndex]; if (t) pickPlaylist(t.id); };
const openTab = t => { const b = np.querySelector(`.np-tabs [data-t="${t}"]`); if (b) b.click(); setSheet(true); };
more.onclick = () => actions('Now playing', [['▤ Add to playlist', () => addB.click()], ['✎ Edit song info', () => { const t = tracks[currentIndex]; if (t && window.editInfo21) editInfo21(t.id); }], ['🖼 Change cover art', () => $('addCoverBtn').click()], ['♪ Lyrics', () => openTab('lyrics')], ['☰ Queue', () => openTab('queue')], ['⚙ Tools (A-B loop, visualizer…)', () => openTab('tools')]]);
let g = null;
np.addEventListener('touchstart', e => { const t = e.touches[0]; g = { edge: t.clientX <= 64, x: t.clientX, y: t.clientY, inSheet: !!e.target.closest('.np-sheet'), head: !!e.target.closest('.np-peek,.np-tabs'), skip: !!e.target.closest('input[type=range],canvas,.bs21') }; }, { passive: true });
np.addEventListener('touchmove', e => {                      // swipe-back: drag from the left edge
  if (!g || g.skip || !g.edge) return; const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
  if (!g.drag && dx > 10 && dx > Math.abs(dy) * 1.2) g.drag = true;
  if (g.drag) { g.dx = Math.max(0, dx); np.style.transition = 'none'; np.style.transform = `translateX(${g.dx}px)`; }
}, { passive: true });
np.addEventListener('touchend', e => {
  if (g && g.drag) {
    const w = innerWidth, done = g.dx > w * 0.35; g = null; np.style.transition = 'transform .25s ease'; np.style.transform = done ? `translateX(${w}px)` : '';
    setTimeout(() => { if (done) $('npClose').click(); np.style.transition = ''; np.style.transform = ''; }, 260); return;
  }
  if (!g || g.skip) { g = null; return; } const t = e.changedTouches[0], dx = t.clientX - g.x, dy = t.clientY - g.y, open = sheet.classList.contains('open');
  if (g.inSheet) { if (open && dy > 70 && (g.head || $('npPanel').scrollTop <= 0)) setSheet(false); else if (!open && dy < -30) setSheet(true); }
  else if (dy > 150 && Math.abs(dx) < 100) { open ? setSheet(false) : $('npClose').click(); }
  else if (dy < -80 && Math.abs(dx) < 80) setSheet(true);
  g = null;
}, { passive: true });

/* progress at ≤10 fps via requestAnimationFrame - runs only while audio plays or the player is open */
let lastT = 0, ticking = false;
function tick(now) {
  if (now - lastT >= 100 && !document.hidden) {
    lastT = now; const a = audios[activeDeck];
    if (a && a.duration) { const p = a.currentTime / a.duration * 100; $('miniProgress').style.width = p + '%'; if (np.classList.contains('open')) $('npSeek').style.setProperty('--p', p + '%'); }
  }
  if (M0X.audio.playing || np.classList.contains('open')) requestAnimationFrame(tick); else ticking = false;
}
const startTick = () => { if (!ticking) { ticking = true; requestAnimationFrame(tick); } };
audios.forEach(a => ['play', 'playing', 'seeked'].forEach(ev => a.addEventListener(ev, startTick)));
new MutationObserver(startTick).observe(np, { attributes: true, attributeFilter: ['class'] });

const sel21 = () => { try { return (JSON.parse(localStorage.getItem('m0x_selected_folder')) || {}).path || ''; } catch { return ''; } };
M0X.nav = {
  go: t => go(t, { force: true }),
  open: (kind, name) => { S.detail = { kind, name }; editMode = false; renderLib(); },
  /** Consumes one level of "back". Returns true if something was closed/changed, false if already at the root (Home). */
  back() {
    const bs = $q('.bs21'); if (bs) { bs.remove(); M0X.ui.restoreFocus(); return true; }
    const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.blur(); return true; }          // 1st Back just hides the keyboard
    const sh = [...document.querySelectorAll('.sheet.open')].pop(); if (sh) { sh.classList.remove('open'); return true; }
    if (np.classList.contains('open')) {
      if (sheet.classList.contains('open')) { setSheet(false); return true; }
      np.style.transition = 'transform .22s ease'; np.style.transform = 'translateX(100%)';
      setTimeout(() => { $('npClose').click(); np.style.transition = ''; np.style.transform = ''; M0X.ui.restoreFocus(); }, 230); return true;
    }
    if (S.detail) { S.detail = null; editMode = false; renderLib(); return true; }
    if (S.tab !== 'home') { go('home'); return true; }
    return false;
  },
  get depth() { return document.querySelectorAll('.bs21').length + (np.classList.contains('open') ? 1 : 0) + (S.detail ? 1 : 0) + (S.tab !== 'home' ? 1 : 0); }
};
window.M21 = { sheet: sheet21,  go: t => go(t, { force: true }), open: (kind, name) => { S.detail = { kind, name }; editMode = false; renderLib(); }, redraw: () => { if (S.detail) renderLib(); }, pick: pickPlaylist, actions, get tab() { return S.tab; }, get inDetail() { return !!S.detail; }, back: () => { S.detail = null; renderLib(); } };
M0X.state.ready = true;
go('home', { force: true });
})();
