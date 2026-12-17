/* m0xplaylitz Core (v2.3.0)
 * One application state and small engine facades. Loaded before the UI layers (v21.js, v215.js, v230.js).
 *
 *   Core ── Audio engine (playback, crossfade)        app.js + v215.js
 *        ├─ Library engine (songs, folders, playlists) app.js + v21.js + v215.js
 *        ├─ Search engine (cached keys)                app.js  (searchKey)
 *        ├─ UI engine (rendering, artwork, sheets)     app.js + v21.js + v230.js
 *        ├─ Navigation (back + screen state)           v21.js  (M0X.nav)
 *        └─ Storage (IndexedDB + localStorage)         app.js  (db*) + M0X.store
 */
(() => {
const M0X = window.M0X = { version: '2.3.5' };

/** The single application state. Screens read from it; only the navigation controller writes to it. */
M0X.state = { tab: 'home', sub: 'all', detail: null, ready: false };

/** Storage engine: safe localStorage helpers (IndexedDB access stays in app.js: dbPut / dbDelete). */
M0X.store = {
  get(key, fallback) { try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
  raw: key => { try { return localStorage.getItem(key); } catch { return null; } }
};

/** Search engine: cached lower-case keys (searchKey in app.js) so typing never re-lower-cases the whole library. */
M0X.search = {
  filter(list, q) { q = String(q || '').toLowerCase(); return q ? list.filter(t => searchKey(t).includes(q)) : list; }
};

/** Audio engine facade: playback keeps running no matter which screen is open. */
M0X.audio = {
  get element() { return audios[activeDeck]; },
  get playing() { const a = audios[activeDeck]; return !!a && !a.paused && !a.ended; },
  get position() { const a = audios[activeDeck]; return a ? a.currentTime : 0; },
  resumeContext() { try { if (typeof audioCtx !== 'undefined' && audioCtx && audioCtx.state === 'suspended') return audioCtx.resume(); } catch { } }
};

/** Sticky message for long jobs: const done = M0X.busy('Scanning…'); ... done(); */
M0X.busy = msg => { let t = document.querySelector('.toast21'); if (!t) { t = document.createElement('div'); t.className = 'toast21'; document.body.appendChild(t); } t.textContent = msg; t.hidden = false; return () => { t.hidden = true; }; };

/** UI helpers: keyboard dismissal and focus restoration. */
let remembered = null;
M0X.ui = {
  isTyping() { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); },
  /** Hide the keyboard (unless we are about to focus the search box). */
  dismissKeyboard(keepSearch) { const a = document.activeElement; if (this.isTyping() && !(keepSearch && a.id === 'searchInput')) a.blur(); },
  /** Remember the search box before a sheet or the player covers it. */
  rememberFocus() { const a = document.activeElement; remembered = a && a.id === 'searchInput' ? a : null; },
  /** Put the cursor back in the search box (only when the Search tab is still showing). */
  restoreFocus() { const r = remembered; remembered = null; if (r && M0X.state.tab === 'search' && document.contains(r)) setTimeout(() => r.focus({ preventScroll: true }), 60); }
};
})();
